import { expect, test } from '@playwright/test';
import { readContactPage, readScopeOfCarePage } from './support/content';

const contact = readContactPage();
const scopeOfCare = readScopeOfCarePage();

test('renders all homepage sections and hero links', async ({ page }) => {
  await page.goto('./');

  for (const id of ['podejscie', 'o-nas', 'zakres', 'kontakt']) {
    await expect(page.locator(`#${id}`)).toBeVisible();
  }

  // Zakres opieki is only a teaser linking to its dedicated page (ADR 0039).
  const zakresTeaser = page.locator('#zakres');
  await expect(zakresTeaser.locator('h2')).toHaveText(scopeOfCare.heading);
  await expect(zakresTeaser).toContainText(scopeOfCare.lead);
  await expect(zakresTeaser.locator('article')).toHaveCount(0);
  await expect(zakresTeaser.locator('a[href="/zakres-opieki/"]')).toBeVisible();

  await expect(page.locator('.hero-banner')).toBeVisible();
  await expect(page.locator('.hero-banner h1')).toContainText('Holimedicine');
  await expect(page.locator('.hero-title-sub')).toHaveText(
    'medycyna holistyczna i terapia manualna w Zawierciu'
  );
  await expect(page.locator('.hero-mark img')).toBeVisible();
  await expect(page.locator('.hero a[href="#kontakt"]')).toBeVisible();
  await expect(page.locator('.hero a[href="#o-nas"]')).toBeVisible();
});

test('renders the compact hero full-bleed beneath the fixed nav', async ({ page }) => {
  await page.goto('./');

  const viewport = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight,
  }));
  const banner = await page.locator('.hero-banner').boundingBox();
  const nav = await page.locator('.nav').boundingBox();

  expect(banner).not.toBeNull();
  expect(nav).not.toBeNull();

  await expect(page.locator('.nav')).toHaveCSS('position', 'fixed');
  expect(banner!.x).toBeCloseTo(0, 0);
  expect(banner!.width).toBeCloseTo(viewport.width, 0);
  expect(banner!.y).toBeCloseTo(0, 0);
  // The hero is content-driven now, so it should be shorter than the viewport.
  expect(banner!.height).toBeLessThan(viewport.height);
  expect(nav!.y).toBeCloseTo(0, 0);
  expect(banner!.y).toBeLessThan(nav!.height);

  for (const href of ['#kontakt', '#o-nas']) {
    const cta = await page.locator(`.hero a[href="${href}"]`).boundingBox();
    expect(cta).not.toBeNull();
    expect(cta!.y + cta!.height).toBeLessThanOrEqual(viewport.height);
  }
});

test('keeps the first section close to the hero', async ({ page }) => {
  await page.goto('./');

  const paddingTop = await page
    .locator('#podejscie')
    .evaluate((el) => parseFloat(getComputedStyle(el).paddingTop));

  expect(paddingTop).toBeLessThanOrEqual(56);
});

test('aligns the scope teaser with the hero and about sections, beside contact', async ({
  page,
}) => {
  await page.goto('./');

  const heroCopy = await page.locator('.hero-copy').boundingBox();
  const aboutEyebrow = await page.locator('#o-nas .eyebrow').boundingBox();
  const zakresEyebrow = await page.locator('#zakres .eyebrow').boundingBox();
  const kontaktBox = await page.locator('#kontakt .contact-box').boundingBox();

  expect(heroCopy).not.toBeNull();
  expect(aboutEyebrow).not.toBeNull();
  expect(zakresEyebrow).not.toBeNull();
  expect(kontaktBox).not.toBeNull();

  // The teaser shares the hero / "O nas" measure (wide-container, 1200px).
  expect(zakresEyebrow!.x).toBeCloseTo(aboutEyebrow!.x, 0);
  expect(zakresEyebrow!.x).toBeCloseTo(heroCopy!.x, 0);

  // Desktop: teaser and contact box sit side by side, tops aligned.
  // Compare the column containers, not the .reveal children (still translated
  // 18px below the fold), whose bounding boxes include that transform.
  const zakresBox = await page.locator('#zakres').boundingBox();
  const kontaktColumn = await page.locator('#kontakt').boundingBox();
  expect(zakresBox).not.toBeNull();
  expect(kontaktColumn).not.toBeNull();
  expect(kontaktBox!.x).toBeGreaterThan(zakresEyebrow!.x);
  expect(Math.abs(kontaktColumn!.y - zakresBox!.y)).toBeLessThanOrEqual(2);
});

test.describe('small phone', () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test('stacks the scope teaser above the contact box', async ({ page }) => {
    await page.goto('./');

    const zakres = await page.locator('#zakres').boundingBox();
    const kontakt = await page.locator('#kontakt .contact-box').boundingBox();

    expect(zakres).not.toBeNull();
    expect(kontakt).not.toBeNull();
    expect(kontakt!.y).toBeGreaterThanOrEqual(zakres!.y + zakres!.height - 2);
    expect(Math.abs(kontakt!.x - zakres!.x)).toBeLessThanOrEqual(2);
  });

  test('wraps long pricing rows instead of overflowing', async ({ page }) => {
    await page.goto('./');

    const pricing = page.locator('details.pricing');
    await pricing.locator('summary').click();

    const sizes = await pricing.evaluate((element) => ({
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    }));
    expect(sizes.scrollWidth).toBeLessThanOrEqual(sizes.clientWidth);
  });
});

test('expands the visit description in the contact section', async ({ page }) => {
  await page.goto('./');

  const faq = page.locator('#kontakt .visit-faq');
  await expect(faq.locator('summary')).toHaveText(contact.visitQuestion);
  await expect(faq.locator('p')).toBeHidden();

  await faq.locator('summary').click();
  await expect(faq.locator('p')).toBeVisible();
  await expect(faq.locator('p')).toHaveText(contact.visitAnswer);
});

test('expands the price list in the contact section', async ({ page }) => {
  await page.goto('./');

  const pricing = page.locator('#kontakt .pricing');
  await expect(pricing.locator('summary')).toHaveText(contact.pricingHeading);

  const rows = pricing.locator('li');
  await expect(rows).toHaveCount(contact.pricingItems.length);
  await expect(rows.first()).toBeHidden();

  await pricing.locator('summary').click();
  await expect(rows.first()).toBeVisible();

  for (const [index, item] of contact.pricingItems.entries()) {
    await expect(rows.nth(index).locator('span').first()).toHaveText(item.name.trim());
    await expect(rows.nth(index).locator('span').last()).toHaveText(item.price.trim());
  }
});

test('keeps the contact accordions in one aligned column', async ({ page }) => {
  await page.goto('./');

  const accordions = page.locator('#kontakt .contact-faq');
  expect(await accordions.count()).toBeGreaterThanOrEqual(2);

  const edges = await accordions.evaluateAll((elements) =>
    elements.map((element) => {
      const box = element.getBoundingClientRect();
      return { left: box.left, right: box.right };
    })
  );

  for (const edge of edges.slice(1)) {
    expect(edge.left).toBeCloseTo(edges[0].left, 0);
    expect(edge.right).toBeCloseTo(edges[0].right, 0);
  }
});

test('shows the Google Calendar schedule when enabled', async ({ page }) => {
  await page.route('https://calendar.google.com/**', (route) => route.abort());
  await page.goto('./');

  const schedule = page.locator('#kontakt .schedule');

  if (!contact.scheduleEnabled || !contact.scheduleEmbedUrl) {
    await expect(schedule).toHaveCount(0);
    return;
  }

  await expect(schedule.locator('summary')).toHaveText(contact.scheduleHeading);
  await expect(schedule.locator('.schedule-embed')).toBeHidden();

  await schedule.locator('summary').click();

  const iframe = schedule.locator('.schedule-embed iframe');
  await expect(iframe).toBeVisible();
  await expect(iframe).toHaveAttribute('src', contact.scheduleEmbedUrl);
  await expect(iframe).toHaveAttribute(
    'title',
    `${contact.scheduleHeading} — kalendarz Google`
  );
  await expect(iframe).toHaveAttribute('loading', 'lazy');
  await expect(schedule.locator('.schedule-link a')).toHaveAttribute(
    'href',
    contact.scheduleEmbedUrl
  );
});

test('scroll-spy marks the current section and clears on contact', async ({ page }) => {
  await page.goto('./');

  const locationLinks = page.locator('[data-nav-section][aria-current="location"]');

  await page.evaluate(() => document.getElementById('podejscie')?.scrollIntoView());
  await expect(page.locator('[data-nav-section="podejscie"][aria-current="location"]')).toHaveCount(2);
  await expect(locationLinks).toHaveCount(2);
  // Zakres opieki is a separate page now, not a homepage scroll-spy section.
  await expect(page.locator('[data-nav-section="zakres"]')).toHaveCount(0);

  await page.evaluate(() => document.getElementById('kontakt')?.scrollIntoView());
  await expect(locationLinks).toHaveCount(0);
});
