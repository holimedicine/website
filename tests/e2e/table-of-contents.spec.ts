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

const openPanel = async (page: Page) => {
  const button = page.locator('[data-toc-toggle]');
  await button.click();
  await expect(page.locator('[data-toc-panel]')).toBeVisible();
  return button;
};

test.describe('article table of contents', () => {
  test('shows a floating collapsed toggle on a long article', async ({ page }) => {
    expect(longArticle, 'No published article with content found').toBeTruthy();
    if (!longArticle || longArticle.headings.length < 3) {
      test.skip(true, 'No long enough published article found');
      return;
    }

    await page.goto(articlePath(longArticle.entry));

    const button = page.locator('[data-toc-toggle]');
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toHaveAttribute('aria-controls', 'article-toc-panel');
    await expect(button).toHaveAccessibleName('Spis treści');
    await expect(page.locator('[data-toc-panel]')).toBeHidden();
  });

  test('lists the rendered headings in order and nests H3 entries', async ({ page }) => {
    const target = mixedArticle ?? longArticle?.entry;
    if (!target) {
      test.skip(true, 'No published article with headings found');
      return;
    }

    await page.goto(articlePath(target));
    await openPanel(page);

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

  test('jumps to a heading, updates the hash and marks it current', async ({ page }) => {
    if (!longArticle || longArticle.headings.length < 3) {
      test.skip(true, 'No long enough published article found');
      return;
    }

    await page.goto(articlePath(longArticle.entry));
    await openPanel(page);

    const target = page.locator('.article-toc-item').nth(1).locator('a');
    const href = await target.getAttribute('href');
    expect(href).toBeTruthy();
    if (!href) return;

    await target.click();

    await expect(page.locator('[data-toc-panel]')).toBeHidden();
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
  });

  test('closes with Escape and returns focus to the toggle', async ({ page }) => {
    if (!longArticle || longArticle.headings.length < 3) {
      test.skip(true, 'No long enough published article found');
      return;
    }

    await page.goto(articlePath(longArticle.entry));
    const button = await openPanel(page);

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
    await openPanel(page);

    await page.locator('.kb-article-content').click({ position: { x: 20, y: 20 } });

    await expect(page.locator('[data-toc-panel]')).toBeHidden();
    await expect(page.locator('[data-toc-toggle]')).toHaveAttribute(
      'aria-expanded',
      'false'
    );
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
    await openPanel(page);

    await page.emulateMedia({ media: 'print' });

    await expect(page.locator('[data-toc]')).toBeHidden();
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
    await openPanel(page);

    const box = await page.locator('[data-toc-panel]').boundingBox();
    expect(box).toBeTruthy();
    if (!box) return;

    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
  });
});
