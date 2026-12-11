import { expect, test, type Page } from '@playwright/test';
import {
  extractArticleHeadings,
  listPublishedArticles,
  type ContentEntry,
} from './support/content';

const articlePath = (entry: ContentEntry) =>
  entry.topic
    ? `baza-wiedzy/${entry.section}/${entry.topic}/${entry.slug}/`
    : `baza-wiedzy/${entry.section}/${entry.slug}/`;

const articles = listPublishedArticles().filter((entry) => entry.hasContent);

// Content-driven: the longest article guarantees the one-viewport threshold and
// plenty of headings, while a heading-less article never qualifies.
const longArticle = [...articles]
  .map((entry) => ({ entry, headings: extractArticleHeadings(entry.body ?? '') }))
  .sort((a, b) => b.headings.length - a.headings.length)[0];

const shortArticle = articles.find(
  (entry) => extractArticleHeadings(entry.body ?? '').length === 0
);

// An article that mixes H2 and H3 verifies the indented outline entries; the
// one with the most headings is guaranteed to be tall enough to show the TOC.
const mixedArticle = articles
  .map((entry) => ({ entry, headings: extractArticleHeadings(entry.body ?? '') }))
  .filter(
    ({ headings }) =>
      headings.length >= 3 &&
      headings.some((heading) => heading.level === 2) &&
      headings.some((heading) => heading.level === 3)
  )
  .sort((a, b) => b.headings.length - a.headings.length)[0]?.entry;

/** Opens the panel only when the current layout starts it collapsed. */
const ensurePanelOpen = async (page: Page) => {
  const panel = page.locator('[data-toc-panel]');
  if (!(await panel.isVisible())) {
    await page.locator('[data-toc-toggle]').click();
  }
  await expect(panel).toBeVisible();
};

test.describe('article table of contents on a wide screen', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('shows the outline as an open sidebar on a long article', async ({ page }) => {
    expect(longArticle, 'No published article with content found').toBeTruthy();
    if (!longArticle || longArticle.headings.length < 3) {
      test.skip(true, 'No long enough published article found');
      return;
    }

    await page.goto(articlePath(longArticle.entry));

    const button = page.locator('[data-toc-toggle]');
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(button).toHaveAttribute('aria-controls', 'article-toc-panel');
    await expect(button).toHaveAccessibleName('Zwiń spis treści');
    await expect(page.locator('[data-toc-panel]')).toBeVisible();

    // The sidebar sits in the right gutter, outside the reading column and
    // aligned with the top of the article body.
    const body = await page.locator('.kb-article-content').boundingBox();
    const toc = await page.locator('[data-toc]').boundingBox();
    expect(body).not.toBeNull();
    expect(toc).not.toBeNull();
    expect(toc!.x).toBeGreaterThan(body!.x + body!.width);
    expect(Math.abs(toc!.y - body!.y)).toBeLessThan(2);

    const position = await page
      .locator('[data-toc]')
      .evaluate((element) => getComputedStyle(element).position);
    expect(position).toBe('sticky');
  });

  test('the floating toggle collapses and reopens the sidebar', async ({ page }) => {
    if (!longArticle || longArticle.headings.length < 3) {
      test.skip(true, 'No long enough published article found');
      return;
    }

    await page.goto(articlePath(longArticle.entry));

    const button = page.locator('[data-toc-toggle]');
    const panel = page.locator('[data-toc-panel]');

    await expect(panel).toBeVisible();
    await button.click();
    await expect(panel).toBeHidden();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toHaveAccessibleName('Spis treści');

    await button.click();
    await expect(panel).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
  });

  test('lists the rendered headings in order and nests H3 entries', async ({ page }) => {
    const target = mixedArticle ?? longArticle?.entry;
    if (!target) {
      test.skip(true, 'No published article with headings found');
      return;
    }

    await page.goto(articlePath(target));
    await ensurePanelOpen(page);

    const rendered = await page
      .locator('.kb-article-content h2, .kb-article-content h3')
      .evaluateAll((elements) =>
        elements
          .map((element) => ({
            id: element.id,
            text: (element.textContent ?? '').trim(),
            level: element.tagName === 'H3' ? 3 : 2,
          }))
          .filter((heading) => heading.id && heading.text)
      );

    const entries = await page
      .locator('.article-toc-item')
      .evaluateAll((items) =>
        items.map((item) => ({
          href: item.querySelector('a')?.getAttribute('href') ?? '',
          text: (item.querySelector('a')?.textContent ?? '').trim(),
          level: item.classList.contains('article-toc-item--h3') ? 3 : 2,
        }))
      );

    expect(entries).toEqual(
      rendered.map(({ id, text, level }) => ({ href: `#${id}`, text, level }))
    );
  });

  test('jumps to a heading, updates the hash and keeps the sidebar open', async ({
    page,
  }) => {
    if (!longArticle || longArticle.headings.length < 3) {
      test.skip(true, 'No long enough published article found');
      return;
    }

    await page.goto(articlePath(longArticle.entry));
    await ensurePanelOpen(page);

    const target = page.locator('.article-toc-item').nth(1).locator('a');
    const href = await target.getAttribute('href');
    expect(href).toBeTruthy();
    if (!href) return;

    await target.click();

    await expect
      .poll(() => page.evaluate(() => decodeURIComponent(window.location.hash)))
      .toBe(href);

    const headingId = href.slice(1);
    await expect
      .poll(() =>
        page.evaluate((id) => {
          const heading = document.getElementById(id);
          if (!heading) return false;
          const rect = heading.getBoundingClientRect();
          return rect.top >= 0 && rect.top < window.innerHeight;
        }, headingId)
      )
      .toBe(true);

    await expect
      .poll(() =>
        page.evaluate(() =>
          document
            .querySelector('.article-toc-link[aria-current="location"]')
            ?.getAttribute('href')
        )
      )
      .toBe(href);

    await expect(page.locator('[data-toc-panel]')).toBeVisible();
  });

  test('stays hidden on a short article', async ({ page }) => {
    test.skip(!shortArticle, 'No short published article found');
    if (!shortArticle) return;

    await page.goto(articlePath(shortArticle));

    await expect(page.locator('[data-toc]')).toBeHidden();
    await expect(page.locator('[data-toc-toggle]')).toBeHidden();
  });

  test('is hidden on paper even when the panel is open', async ({ page }) => {
    if (!longArticle || longArticle.headings.length < 3) {
      test.skip(true, 'No long enough published article found');
      return;
    }

    await page.goto(articlePath(longArticle.entry));
    await ensurePanelOpen(page);

    await page.emulateMedia({ media: 'print' });

    await expect(page.locator('[data-toc]')).toBeHidden();
  });
});

test.describe('article table of contents on a narrow screen', () => {
  test.use({ viewport: { width: 900, height: 900 } });

  test('starts collapsed with a floating toggle', async ({ page }) => {
    if (!longArticle || longArticle.headings.length < 3) {
      test.skip(true, 'No long enough published article found');
      return;
    }

    await page.goto(articlePath(longArticle.entry));

    const button = page.locator('[data-toc-toggle]');
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toHaveAccessibleName('Spis treści');
    await expect(page.locator('[data-toc-panel]')).toBeHidden();
  });

  test('opens the overlay, closes with Escape and returns focus', async ({ page }) => {
    if (!longArticle || longArticle.headings.length < 3) {
      test.skip(true, 'No long enough published article found');
      return;
    }

    await page.goto(articlePath(longArticle.entry));
    await ensurePanelOpen(page);
    const button = page.locator('[data-toc-toggle]');

    await page.keyboard.press('Escape');

    await expect(page.locator('[data-toc-panel]')).toBeHidden();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();
  });

  test('closes when clicking outside the widget', async ({ page }) => {
    if (!longArticle || longArticle.headings.length < 3) {
      test.skip(true, 'No long enough published article found');
      return;
    }

    await page.goto(articlePath(longArticle.entry));
    await ensurePanelOpen(page);

    await page.locator('.kb-article-content').click({ position: { x: 20, y: 20 } });

    await expect(page.locator('[data-toc-panel]')).toBeHidden();
    await expect(page.locator('[data-toc-toggle]')).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  test('closes after clicking a link', async ({ page }) => {
    if (!longArticle || longArticle.headings.length < 3) {
      test.skip(true, 'No long enough published article found');
      return;
    }

    await page.goto(articlePath(longArticle.entry));
    await ensurePanelOpen(page);

    await page.locator('.article-toc-item').nth(1).locator('a').click();

    await expect(page.locator('[data-toc-panel]')).toBeHidden();
    await expect(page.locator('[data-toc-toggle]')).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });
});

test.describe('article table of contents on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('keeps the open panel inside the viewport', async ({ page }) => {
    if (!longArticle || longArticle.headings.length < 3) {
      test.skip(true, 'No long enough published article found');
      return;
    }

    await page.goto(articlePath(longArticle.entry));
    await ensurePanelOpen(page);

    const box = await page.locator('[data-toc-panel]').boundingBox();
    expect(box).toBeTruthy();
    if (!box) return;

    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
  });
});
