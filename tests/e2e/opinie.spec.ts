import { expect, test } from '@playwright/test';
import { listOpinie, readOpiniePage } from './support/content';

const opiniePage = readOpiniePage();
const opinie = listOpinie();

test('homepage shows the Opinie box under Zakres opieki, beside Kontakt', async ({
  page,
}) => {
  await page.route('**platform.docplanner.com/**', (route) => route.abort());
  await page.goto('./');

  const section = page.locator('#opinie');
  await expect(section).toBeVisible();
  await expect(section.locator('h2')).toHaveText(opiniePage.heading);

  const cards = section.locator('.opinia-card');
  await expect(cards).toHaveCount(Math.min(3, opinie.length));

  for (const opinia of opinie.slice(0, 3)) {
    await expect(section).toContainText(opinia.authorDisplay);
    await expect(section).toContainText(opinia.body);
  }

  if (opinie.length === 0) {
    await expect(section).toContainText(opiniePage.emptyText);
  }

  await expect(section.locator('a[href="/opinie/#dodaj-opinie"]')).toContainText(
    opiniePage.addReviewLabel
  );

  // The ZnanyLekarz widget lives in this box (fallback anchor; the live
  // script is not asserted here so the test stays offline-deterministic).
  if (opiniePage.externalUrl) {
    await expect(section.locator('.zl-widget-box a.zl-url')).toBeAttached();
  }

  // Desktop layout: the box sits in the left column under the Zakres opieki
  // teaser (same left edge), with Kontakt in the right column beside it.
  const zakres = await page.locator('#zakres').boundingBox();
  const kontakt = await page.locator('#kontakt').boundingBox();
  const opinieBox = await section.boundingBox();
  const zakresEyebrow = await page.locator('#zakres .eyebrow').boundingBox();
  expect(zakres).not.toBeNull();
  expect(kontakt).not.toBeNull();
  expect(opinieBox).not.toBeNull();
  expect(zakresEyebrow).not.toBeNull();
  expect(opinieBox!.x).toBeCloseTo(zakresEyebrow!.x, 0);
  expect(opinieBox!.y).toBeGreaterThanOrEqual(zakres!.y + zakres!.height - 2);
  expect(kontakt!.x).toBeGreaterThan(opinieBox!.x);
});

test('renders all published opinions and the external portals block on /opinie/', async ({
  page,
}) => {
  // Keep the ZnanyLekarz widget script out of the test run: the assertions
  // below target the server-rendered fallback anchor, not the live widget.
  await page.route('**platform.docplanner.com/**', (route) => route.abort());
  await page.goto('./opinie/');

  const cards = page.locator('.opinia-card');
  await expect(cards).toHaveCount(opinie.length);
  await expect(page.locator('.opinie-column-own h2')).toHaveText(opiniePage.ownHeading);
  await expect(page.locator('.opinie-column-external h2')).toHaveText(opiniePage.externalHeading);

  if (opiniePage.externalUrl) {
    const widget = page.locator('.opinie-column-external .zl-widget-box');
    await expect(widget).toBeAttached();
    const anchor = widget.locator('a.zl-url');
    await expect(anchor).toHaveAttribute('href', opiniePage.externalUrl);
    await expect(anchor).toHaveAttribute('data-zlw-opinion', 'true');
    await expect(widget.locator('script#zl-widget-s')).toHaveAttribute(
      'src',
      /platform\.docplanner\.com\/js\/widget\.js$/
    );
  } else {
    await expect(page.locator('.opinie-column-external .zl-widget-box')).toHaveCount(0);
  }

  // Desktop: own opinions form the left column, ZnanyLekarz the right one.
  const own = await page.locator('.opinie-column-own').boundingBox();
  const external = await page.locator('.opinie-column-external').boundingBox();
  expect(own).not.toBeNull();
  expect(external).not.toBeNull();
  expect(external!.x).toBeGreaterThan(own!.x);
  expect(Math.abs(external!.y - own!.y)).toBeLessThanOrEqual(2);
});

test.describe('small phone', () => {
  test.use({ viewport: { width: 375, height: 700 } });

  test('stacks the ZnanyLekarz column below our own opinions', async ({ page }) => {
    await page.goto('./opinie/');

    const own = await page.locator('.opinie-column-own').boundingBox();
    const external = await page.locator('.opinie-column-external').boundingBox();
    expect(own).not.toBeNull();
    expect(external).not.toBeNull();
    expect(external!.y).toBeGreaterThanOrEqual(own!.y + own!.height - 2);
    expect(Math.abs(external!.x - own!.x)).toBeLessThanOrEqual(2);
  });
});

test('opinion form requires consents and does not publish before moderation', async ({ page }) => {
  await page.goto('./opinie/#dodaj-opinie');

  const form = page.locator('#opinie-form');
  await expect(form).toBeVisible();
  await expect(page.locator('#dodaj-opinie h2')).toHaveText(opiniePage.formHeading);

  // Public display is first name + surname initial only.
  await expect(form).toContainText('imię i inicjał nazwiska');

  for (const name of ['usedService', 'acceptTerms', 'consentRodo']) {
    const checkbox = form.locator(`input[name="${name}"]`);
    expect(await checkbox.evaluate((el) => (el as HTMLInputElement).required)).toBe(true);
    await expect(checkbox).not.toBeChecked();
  }

  await expect(form.locator('a[href="/regulamin-opinii/"]')).toBeVisible();
  await expect(form.locator('a[href="/polityka-prywatnosci/"]')).toBeVisible();
  await expect(form.locator('input[name="rating"][value="5"]')).toBeChecked();

  // Submitting with filled fields but no consents must not go through:
  // native validation blocks it and no success status appears.
  await form.locator('#opinie-first-name').fill('Anna');
  await form.locator('#opinie-last-name').fill('Kowalska');
  await form.locator('#opinie-email').fill('anna@example.pl');
  await form.locator('#opinie-body').fill('Polecam gabinet.');
  await form.getByRole('button', { name: /Wyślij opinię/ }).click();
  await expect(form.locator('[data-opinie-status]')).toBeHidden();
});
