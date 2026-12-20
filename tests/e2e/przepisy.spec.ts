import { expect, test } from '@playwright/test';
import {
  listCategories,
  listEntries,
  type CategoryEntry,
  type ContentEntry,
} from './support/content';

const categories = listCategories();
const entriesBySlug = new Map(listEntries('przepisy').map((entry) => [entry.slug, entry]));
const titlesFor = (category: CategoryEntry) =>
  category.recipes.map((slug) => entriesBySlug.get(slug)?.title ?? slug);

test('shows the first category tab by default', async ({ page }) => {
  await page.goto('przepisy/');

  const [first, ...rest] = categories;
  await expect(page.locator('.subcat-tab.active')).toHaveText(first.title);
  await expect(page.locator(`#${first.slug}`)).toHaveClass(/active/);
  const tabs = page.locator('.subcat-tab');
  await expect(tabs).toHaveCount(categories.length);
  for (const [index, category] of categories.entries()) {
    await expect(tabs.nth(index)).toHaveAttribute('aria-controls', category.slug);
    await expect(tabs.nth(index)).toHaveAttribute(
      'aria-pressed',
      index === 0 ? 'true' : 'false'
    );
  }
  for (const category of rest) {
    await expect(page.locator(`#${category.slug}`)).not.toHaveClass(/active/);
  }
  for (const category of categories) {
    await expect(page.locator(`#${category.slug} .recipe-card h3`)).toHaveText(
      titlesFor(category)
    );
  }
});

test('switches between category tabs', async ({ page }) => {
  await page.goto('przepisy/');

  for (const category of categories.slice(1)) {
    await page.getByRole('button', { name: category.title }).click();

    await expect(page.locator('.subcat-tab.active')).toHaveText(category.title);
    await expect(page.locator(`#${category.slug}`)).toHaveClass(/active/);
    for (const other of categories) {
      if (other.slug !== category.slug) {
        await expect(page.locator(`#${other.slug}`)).not.toHaveClass(/active/);
      }
    }
    for (const other of categories) {
      await expect(
        page.locator(`.subcat-tab[data-target="${other.slug}"]`)
      ).toHaveAttribute('aria-pressed', other.slug === category.slug ? 'true' : 'false');
    }
  }
});

test('updates the hash when switching category tabs', async ({ page }) => {
  test.skip(categories.length < 2, 'Needs at least two recipe categories');

  const category = categories[categories.length - 1];

  await page.goto('przepisy/');
  await page.getByRole('button', { name: category.title, exact: true }).click();

  await expect(page).toHaveURL(new RegExp(`#${category.slug}$`));
});

test('activates a category from a hash deep link', async ({ page }) => {
  test.skip(categories.length < 2, 'Needs at least two recipe categories');

  const category = categories[categories.length - 1];

  await page.goto(`przepisy/#${category.slug}`);

  await expect(page.locator('.subcat-tab.active')).toHaveText(category.title);
  await expect(page.locator(`#${category.slug}`)).toHaveClass(/active/);
  await expect(page.locator(`#${categories[0].slug}`)).not.toHaveClass(/active/);
});

test('loads cover images from the production base path', async ({ page }) => {
  await page.goto('przepisy/');

  for (const category of categories) {
    await page.getByRole('button', { name: category.title }).click();

    const withImages = category.recipes
      .map((slug) => entriesBySlug.get(slug))
      .filter((entry): entry is ContentEntry => Boolean(entry?.coverImage));
    const images = page.locator(`#${category.slug} img.recipe-img`);
    await expect(images).toHaveCount(withImages.length);

    for (const [index, entry] of withImages.entries()) {
      const image = images.nth(index);
      await expect(image).toHaveAttribute('alt', entry.alt ?? entry.title.trim());
      await expect(image).toHaveAttribute('width', /^[1-9]\d*$/);
      await expect(image).toHaveAttribute('height', /^[1-9]\d*$/);
    }

    const sources = await images.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('src') ?? '')
    );
    expect(sources).toHaveLength(withImages.length);
    for (const source of sources) {
      expect(source).toContain('_astro/');
    }

    const srcsets = await images.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('srcset') ?? '')
    );
    for (const srcset of srcsets) {
      expect(srcset).toContain('_astro/');
    }

    await page.locator(`#${category.slug}`).scrollIntoViewIfNeeded();
    await expect
      .poll(async () =>
        images.evaluateAll((elements) =>
          (elements as HTMLImageElement[]).every(
            (element) => element.complete && element.naturalWidth > 0
          )
        )
      )
      .toBe(true);
  }
});

test('renders one dialog per unique recipe', async ({ page }) => {
  await page.goto('przepisy/');

  const uniqueSlugs = [...new Set(categories.flatMap((category) => category.recipes))];
  const dialogs = page.locator('dialog.recipe-modal');

  await expect(dialogs).toHaveCount(uniqueSlugs.length);

  const ids = await dialogs.evaluateAll((elements) => elements.map((element) => element.id));
  expect(ids).toEqual(uniqueSlugs.map((slug) => `przepis-${slug}`));
});

test('opens a recipe modal with the full recipe and closes it', async ({ page }) => {
  const entries = listEntries('przepisy');
  const entry = entries.find((item) => item.hasContent);
  if (!entry) throw new Error('No recipe with a full description found');

  const category = categories.find((item) => item.recipes.includes(entry.slug));
  if (!category) throw new Error(`Recipe ${entry.slug} is not assigned to any category`);

  await page.goto('przepisy/');
  await page.getByRole('button', { name: category.title, exact: true }).click();

  const card = page
    .locator(`#${category.slug} .recipe-card`)
    .filter({ hasText: entry.title.trim() })
    .first();
  await card.locator('.recipe-card-open').click();

  const dialog = page.locator(`#przepis-${entry.slug}`);
  await expect(dialog).toBeVisible();
  await expect(page.locator(`#przepis-${entry.slug}-title`)).toHaveText(entry.title);
  await expect(dialog.locator('.recipe-modal-author')).toHaveText(`Autor: ${entry.author}`);
  await expect(dialog.locator('.recipe-modal-tag')).toBeVisible();
  await expect(dialog.locator('.recipe-modal-summary')).toBeVisible();
  await expect(dialog.locator('.rich-text')).not.toBeEmpty();
  await expect(page).toHaveURL(new RegExp(`#przepis-${entry.slug}$`));

  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page).not.toHaveURL(/#/);

  await card.locator('.recipe-card-open').click();
  await expect(dialog).toBeVisible();
  await dialog.locator('.recipe-modal-close').click();
  await expect(dialog).not.toBeVisible();
  await expect(card.locator('.recipe-card-open')).toBeFocused();
});

test('opens a recipe modal from a hash deep link and activates its category', async ({ page }) => {
  const entry = listEntries('przepisy').find((item) => item.hasContent);
  if (!entry) throw new Error('No recipe with a full description found');

  const category = categories.find((item) => item.recipes.includes(entry.slug));
  if (!category) throw new Error(`Recipe ${entry.slug} is not assigned to any category`);

  await page.goto(`przepisy/#przepis-${entry.slug}`);

  await expect(page.locator(`#przepis-${entry.slug}`)).toBeVisible();
  await expect(page.locator('.subcat-tab.active')).toHaveText(category.title);
  await expect(page.locator(`#${category.slug}`)).toHaveClass(/active/);
});

test('shows a placeholder for recipes without a full description', async ({ page }) => {
  const entry = listEntries('przepisy').find((item) => !item.hasContent);
  if (!entry) throw new Error('No recipe without a full description found');

  await page.goto(`przepisy/#przepis-${entry.slug}`);

  const dialog = page.locator(`#przepis-${entry.slug}`);
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.recipe-modal-empty')).toHaveText(
    'Pełny przepis pojawi się wkrótce.'
  );
  await expect(dialog.locator('.rich-text')).toHaveCount(0);
});
