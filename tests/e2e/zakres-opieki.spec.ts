import { expect, test } from '@playwright/test';
import { readScopeOfCarePage } from './support/content';

const scopeOfCare = readScopeOfCarePage();

test('renders the scope-of-care page from CMS content', async ({ page }) => {
  await page.goto('zakres-opieki/');

  await expect(page.locator('.page-header h1')).toHaveText(scopeOfCare.heading);
  await expect(page.locator('.page-header .lead')).toHaveText(scopeOfCare.lead);

  const items = page.locator('.zakres-item');
  await expect(items).toHaveCount(scopeOfCare.items.length);

  for (const [index, item] of scopeOfCare.items.entries()) {
    const rendered = items.nth(index);
    await expect(rendered.locator('h2')).toHaveText(item.title);
    await expect(rendered.locator('p').first()).toHaveText(item.body);

    const link = rendered.locator('a.zakres-link');
    if (item.href) {
      await expect(link).toHaveAttribute('href', item.href);
      await expect(link).toContainText(item.linkLabel ?? '');
    } else {
      await expect(link).toHaveCount(0);
    }
  }
});

test('index links point at the service anchors on the page', async ({ page }) => {
  await page.goto('zakres-opieki/');

  const itemIds = await page
    .locator('.zakres-item')
    .evaluateAll((elements) => elements.map((element) => element.id));
  const indexHrefs = await page
    .locator('.zakres-index a')
    .evaluateAll((elements) => elements.map((element) => element.getAttribute('href')));

  expect(itemIds).toHaveLength(scopeOfCare.items.length);
  expect(indexHrefs).toEqual(itemIds.map((id) => `#${id}`));
});

test('marks Zakres opieki current in the nav and links the visit CTA to contact', async ({
  page,
}) => {
  await page.goto('zakres-opieki/');

  const currentLinks = page.locator('[data-nav-page="zakres-opieki"]');
  await expect(currentLinks).toHaveCount(2);
  for (let index = 0; index < 2; index += 1) {
    await expect(currentLinks.nth(index)).toHaveAttribute('aria-current', 'page');
    await expect(currentLinks.nth(index)).toHaveAttribute('href', '/zakres-opieki');
  }

  await expect(page.locator('.zakres-cta a[href="/#kontakt"]')).toBeVisible();
});
