import { expect, test } from '@playwright/test';
import {
  listCategories,
  listEntries,
  listProductSections,
  listProducts,
  listPublishedArticles,
  readContactPage,
} from './support/content';

const contactPage = readContactPage();
import { slugify } from '../../src/utils/slug';

const article = listPublishedArticles().find((entry) => entry.hasContent);

const articlePath = (entry: NonNullable<typeof article>) =>
  entry.topic
    ? `baza-wiedzy/${entry.section}/${entry.topic}/${entry.slug}/`
    : `baza-wiedzy/${entry.section}/${entry.slug}/`;

test.describe('print styles', () => {
  test('prints an article without site chrome and with a source URL and QR', async ({ page }) => {
    if (!article) throw new Error('No published article with content found');

    await page.goto(articlePath(article));

    // The running header/footer must never show on screen.
    await expect(page.locator('.print-chrome')).toBeHidden();

    await page.emulateMedia({ media: 'print' });

    await expect(page.locator('.nav')).toBeHidden();
    await expect(page.locator('.site-footer')).toBeHidden();
    await expect(page.locator('.kb-breadcrumbs')).toBeHidden();
    await expect(page.locator('.print-button')).toBeHidden();
    await expect(page.locator('.kb-article-content')).toBeVisible();
    await expect(page.locator('.print-band-header')).toBeVisible();
    await expect(page.locator('.print-band-footer')).toBeVisible();
    await expect(page.locator('.print-band-header .print-wordmark')).toHaveText('holimedicine.eu');
    await expect(page.locator('[data-print-url]')).toHaveText(page.url());
    await expect(page.locator('[data-print-path]')).toHaveText(new URL(page.url()).pathname);
    await expect(page.locator('[data-print-qr] svg')).toBeVisible();
    await expect(
      page.locator('.print-qr:has([data-print-qr]) .print-qr-label')
    ).toContainText('Umów wizytę');
    await expect(page.locator('[data-print-article-qr] svg')).toBeVisible();
    await expect(
      page.locator('.print-qr:has([data-print-article-qr]) .print-qr-label')
    ).toContainText('Ten artykuł');
    await expect(page.locator('[data-print-article-url]')).toHaveText(
      page.url().replace(/^https?:\/\//, '')
    );
    if (contactPage.phone) {
      await expect(page.locator('.print-band-footer')).toContainText(contactPage.phone);
    }
    if (contactPage.email) {
      await expect(page.locator('.print-band-footer')).toContainText(contactPage.email);
    }

    // Phone and e-mail render on separate lines, and the footer text column
    // keeps a readable floor width so the band cannot squeeze into a narrow
    // strip (WebKit) or overgrow the bottom margin.
    const expectedContactLines = [contactPage.phone, contactPage.email].filter(Boolean).length;
    await expect(page.locator('.print-band-footer .print-contact')).toHaveCount(
      expectedContactLines
    );
    const bandTextBox = await page.locator('.print-band-footer .print-band-text').boundingBox();
    expect(bandTextBox?.width ?? 0).toBeGreaterThanOrEqual(185);
    const bandBox = await page.locator('.print-band-footer').boundingBox();
    expect(bandBox?.height ?? Infinity).toBeLessThanOrEqual(95);

    // Nothing in the footer band may overflow its right edge (the booking
    // label was clipped at the paper edge in WebKit when the band only
    // spanned the inset 150mm).
    const bandOverflow = await page
      .locator('.print-band-footer')
      .evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(bandOverflow).toBeLessThanOrEqual(1);
    const bookingLabelBox = await page
      .locator('.print-qr:has([data-print-qr]) .print-qr-label')
      .boundingBox();
    expect(
      (bookingLabelBox?.x ?? Infinity) + (bookingLabelBox?.width ?? Infinity)
    ).toBeLessThanOrEqual((bandBox?.x ?? 0) + (bandBox?.width ?? 0) + 1);
  });

  test('regenerates the article QR for the exact printed link', async ({ page }) => {
    if (!article) throw new Error('No published article with content found');

    await page.goto(articlePath(article));

    const articleQr = page.locator('[data-print-article-qr] svg');
    await expect(page.locator('[data-print-article-url]')).toHaveText(
      page.url().replace(/^https?:\/\//, '')
    );
    const before = await articleQr.innerHTML();

    await page.evaluate(() => {
      window.history.pushState(null, '', `${window.location.pathname}#fragment`);
      window.dispatchEvent(new Event('beforeprint'));
    });

    await expect(page.locator('[data-print-article-url]')).toHaveText(
      `${new URL(page.url()).host}${new URL(page.url()).pathname}#fragment`
    );
    await expect.poll(async () => articleQr.innerHTML()).not.toBe(before);
  });

  test('the print button calls window.print', async ({ page }) => {
    if (!article) throw new Error('No published article with content found');

    await page.addInitScript(() => {
      Object.defineProperty(window, 'print', {
        configurable: true,
        value: () => {
          (window as unknown as { __printCalled?: boolean }).__printCalled = true;
        },
      });
    });

    await page.goto(articlePath(article));
    await page.locator('.print-button').click();

    expect(
      await page.evaluate(
        () => (window as unknown as { __printCalled?: boolean }).__printCalled
      )
    ).toBe(true);
  });

  test('prints from the top of the page so the fixed footer is not clipped', async ({ page }) => {
    await page.goto('baza-wiedzy/suplementy/');
    await page.evaluate(() => window.scrollTo(0, 600));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    // Chromium anchors fixed footers to the scrolled viewport when paginating.
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });

  test('reveals the active recipe category and hides card images on paper', async ({ page }) => {
    test.skip(listCategories().length === 0, 'No recipe categories configured');

    await page.goto('przepisy/');
    await page.emulateMedia({ media: 'print' });

    // Tabs disappear; the active tab title becomes the printed category heading.
    await expect(page.locator('.subcat-tabs')).toBeHidden();
    const activePanel = page.locator('.subcat-panel.active');
    await expect(activePanel.locator('.print-only.sub-title')).toBeVisible();

    const grid = activePanel.locator('.recipes-grid');
    if ((await grid.count()) > 0) {
      await expect
        .poll(() => grid.evaluate((element) => getComputedStyle(element).opacity))
        .toBe('1');
    }

    const images = activePanel.locator('.recipe-img');
    if ((await images.count()) > 0) {
      await expect(images.first()).toBeHidden();
    }
  });

  test('makes scroll-reveal sections below the fold visible on paper', async ({ page }) => {
    await page.goto('baza-wiedzy/suplementy/');

    // The last product grid sits far below the viewport, so its IntersectionObserver
    // has not revealed it yet on screen.
    const lastGrid = page.locator('.prod-grid').last();
    await expect
      .poll(() => lastGrid.evaluate((element) => getComputedStyle(element).opacity))
      .toBe('0');

    await page.emulateMedia({ media: 'print' });

    await expect
      .poll(() => lastGrid.evaluate((element) => getComputedStyle(element).opacity))
      .toBe('1');
  });

  test('prints only the open recipe modal', async ({ page }) => {
    const recipe = listEntries('przepisy').find((entry) => entry.hasContent);
    if (!recipe) throw new Error('No recipe with content found');

    await page.goto(`przepisy/#przepis-${recipe.slug}`);
    const dialog = page.locator(`#przepis-${recipe.slug}`);
    await expect(dialog).toBeVisible();

    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    await page.emulateMedia({ media: 'print' });

    await expect(dialog).toBeVisible();
    await expect(page.locator('.page-header')).toBeHidden();
    await expect(page.locator('.nav')).toBeHidden();
    await expect(dialog.locator('.recipe-modal-content')).toBeVisible();
    await expect(dialog.locator('.recipe-modal-close')).toBeHidden();
    await expect(dialog.locator('.print-button')).toBeHidden();
    await expect(page.locator('.print-band-header')).toBeVisible();
    await expect(page.locator('.print-band-footer')).toBeVisible();
    await expect(page.locator('[data-print-url]')).toHaveText(page.url());
    await expect(page.locator('[data-print-path]')).toHaveText(
      `${new URL(page.url()).pathname}${new URL(page.url()).hash}`
    );
    await expect(page.locator('[data-print-qr] svg')).toBeVisible();
    await expect(page.locator('[data-print-article-qr] svg')).toBeVisible();
    await expect(page.locator('[data-print-article-url]')).toContainText(
      new URL(page.url()).hash
    );

    await expect
      .poll(() => dialog.evaluate((element) => getComputedStyle(element).position))
      .toBe('static');
    await expect
      .poll(() =>
        dialog
          .locator('.recipe-modal-scroll')
          .evaluate((element) => getComputedStyle(element).overflowY)
      )
      .toBe('visible');

    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  });

  test('prints only the open product modal', async ({ page }) => {
    const products = listProducts();
    const cardSection = listProductSections().find(
      (section) => section.display === 'cards' && section.items.length > 0
    );
    const productSlug = cardSection?.items.find((slug) =>
      products.some((product) => product.slug === slug && product.hasContent)
    );

    test.skip(!productSlug, 'No product with content in a card section found');
    if (!productSlug) return;

    const dialogId = `produkt-${slugify(productSlug)}`;
    await page.goto(`baza-wiedzy/suplementy/#${dialogId}`);
    const dialog = page.locator(`#${dialogId}`);
    await expect(dialog).toBeVisible();

    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    await page.emulateMedia({ media: 'print' });

    await expect(dialog).toBeVisible();
    await expect(page.locator('.page-header')).toBeHidden();
    await expect(dialog.locator('.prod-modal-content')).toBeVisible();
    await expect(dialog.locator('.prod-modal-close')).toBeHidden();
    await expect(dialog.locator('.print-button')).toBeHidden();

    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  });

  test('lets supplement tables use the full print width', async ({ page }) => {
    await page.goto('baza-wiedzy/suplementy/');

    // The current CMS content has no table section, so inject the same markup
    // the page would render. This keeps the test focused on the print CSS.
    await page.evaluate(() => {
      const wrap = document.createElement('div');
      wrap.className = 'table-wrap';
      wrap.innerHTML =
        '<table class="prod-table"><thead><tr><th>Substancja</th><th>Preparat</th></tr></thead><tbody><tr><td>Przykład</td><td>Przykład</td></tr></tbody></table>';
      document.querySelector('.section')?.append(wrap);
    });

    await page.emulateMedia({ media: 'print' });

    const tableWrap = page.locator('.table-wrap');
    const table = tableWrap.locator('table.prod-table');

    await expect(tableWrap).toBeVisible();
    await expect
      .poll(() => tableWrap.evaluate((element) => getComputedStyle(element).overflowX))
      .toBe('visible');
    await expect
      .poll(() => table.evaluate((element) => getComputedStyle(element).minWidth))
      .toBe('0px');
    await expect
      .poll(() => table.locator('thead').evaluate((element) => getComputedStyle(element).display))
      .toBe('table-header-group');
  });
});
