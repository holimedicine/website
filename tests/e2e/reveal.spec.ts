import { expect, test, type Page } from '@playwright/test';
import { listKnowledgeSections, listProductSections } from './support/content';

// `.reveal` blocks start at `opacity: 0` and are revealed by an
// IntersectionObserver in SiteLayout.astro. On a phone the card grids stack
// into one column, so a grid can be several viewports tall; a fractional
// threshold would never be reached and the section stayed invisible. These
// tests scroll through the page at phone widths and assert every visible
// `.reveal` block ends up revealed.

const knowledgeSection = listKnowledgeSections().find((section) => !section.href);
const cardSection = listProductSections().find((section) => section.display === 'cards');

const pages = [
  './',
  'baza-wiedzy/',
  ...(knowledgeSection ? [`baza-wiedzy/${knowledgeSection.slug}/`] : []),
  'edukacja/',
  'baza-wiedzy/suplementy/',
  'przepisy/',
  'wspolpraca/',
  'zakres-opieki/',
];

const scrollThrough = async (page: Page) => {
  await page.evaluate(async () => {
    const step = Math.max(200, window.innerHeight * 0.8);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
};

/**
 * Blocks still hidden after scrolling. Zero-sized blocks are skipped: they are
 * the inactive recipe tab panels, which are revealed when their tab opens.
 */
const hiddenBlocks = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('.reveal')).flatMap((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return [];

      const opacity = Number(getComputedStyle(element).opacity);
      if (element.classList.contains('reveal-visible') && opacity === 1) return [];

      return [
        {
          className: element.className,
          height: Math.round(rect.height),
          opacity: getComputedStyle(element).opacity,
        },
      ];
    })
  );

test.describe('scroll reveal on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 } });

  for (const path of pages) {
    test(`reveals every section on ${path}`, async ({ page }) => {
      await page.goto(path);
      await scrollThrough(page);

      // Playwright's `toBeVisible()` ignores `opacity`, so the check reads the
      // computed style instead and polls until the fade transition finishes.
      await expect.poll(() => hiddenBlocks(page), { timeout: 5_000 }).toEqual([]);
    });
  }
});

test.describe('scroll reveal on a small phone', () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test('reveals the tall product card grid', async ({ page }) => {
    expect(cardSection, 'No card section configured in the CMS.').toBeTruthy();
    if (!cardSection) return;

    await page.goto('baza-wiedzy/suplementy/');

    const grid = page.locator(
      `.prod-section[data-section="${cardSection.slug}"] .prod-grid`
    );
    await grid.evaluate((element) => element.scrollIntoView({ block: 'start' }));

    await expect(grid).toHaveClass(/reveal-visible/);
    await expect
      .poll(() => grid.evaluate((element) => getComputedStyle(element).opacity))
      .toBe('1');
  });

  test('reveals the scope-of-care list', async ({ page }) => {
    await page.goto('zakres-opieki/');

    const list = page.locator('.zakres-list');
    await list.evaluate((element) => element.scrollIntoView({ block: 'start' }));

    await expect(list).toHaveClass(/reveal-visible/);
    await expect
      .poll(() => list.evaluate((element) => getComputedStyle(element).opacity))
      .toBe('1');
  });
});
