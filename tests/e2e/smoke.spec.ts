import { expect, test } from '@playwright/test';
import {
  listKnowledgeSections,
  readCollaborationPage,
  readContactPage,
  readKnowledgePage,
} from './support/content';

const collaboration = readCollaborationPage();
const contactPage = readContactPage();
const knowledge = readKnowledgePage();
const section = listKnowledgeSections().find((candidate) => !candidate.href);

const pages = [
  {
    path: './',
    title: 'Holimedicine — medycyna holistyczna i terapia manualna',
    canonical: 'https://holimedicine.eu/',
    heading: 'Holimedicine',
  },
  {
    path: 'baza-wiedzy/',
    title: 'Baza wiedzy o zdrowiu — sekcje i artykuły | Holimedicine',
    canonical: 'https://holimedicine.eu/baza-wiedzy/',
    heading: knowledge.title,
  },
  ...(section
    ? [
        {
          path: `baza-wiedzy/${section.slug}/`,
          title: `${section.title} — Baza wiedzy | Holimedicine`,
          canonical: `https://holimedicine.eu/baza-wiedzy/${section.slug}/`,
          heading: section.title,
        },
      ]
    : []),
  {
    path: 'edukacja/',
    title: 'Wszystkie artykuły — Baza wiedzy | Holimedicine',
    canonical: 'https://holimedicine.eu/edukacja/',
    heading: 'Wszystkie artykuły',
  },
  {
    path: 'przepisy/',
    title: 'Zdrowe przepisy niskowęglowodanowe | Holimedicine',
    canonical: 'https://holimedicine.eu/przepisy/',
    heading: 'Jemy tak, jak zalecamy',
  },
  {
    path: 'baza-wiedzy/suplementy/',
    title: 'Suplementy i probiotyki — co mówią badania | Holimedicine',
    canonical: 'https://holimedicine.eu/baza-wiedzy/suplementy/',
    heading: 'Suplementy i probiotyki – co mówią badania',
  },
  {
    path: 'wspolpraca/',
    title: 'Współpraca — warsztaty i projekty o zdrowiu | Holimedicine',
    canonical: 'https://holimedicine.eu/wspolpraca/',
    heading: collaboration.heading,
  },
  {
    path: 'wspolpraca/partnerzy/',
    title: `${collaboration.partnersHeading} | Holimedicine`,
    canonical: 'https://holimedicine.eu/wspolpraca/partnerzy/',
    heading: collaboration.partnersHeading,
  },
];

for (const pageInfo of pages) {
  test(`renders ${pageInfo.path}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    // The ZnanyLekarz widget (homepage Opinie box) refuses localhost
    // referers with a 403, which would surface as a console error here.
    // Block its loader in tests; the fallback anchor is asserted in
    // opinie.spec.ts, and the live widget is verified manually.
    await page.route('**platform.docplanner.com/**', (route) =>
      route.fulfill({ contentType: 'application/javascript', body: '' })
    );
    await page.route('**widgets.znanylekarz.pl/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '' })
    );

    const response = await page.goto(pageInfo.path, { waitUntil: 'load' });

    expect(response?.ok()).toBe(true);
    await expect(page).toHaveTitle(pageInfo.title);
    await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
    await expect(page.locator('main#main')).toHaveCount(1);
    await expect(page.locator('a.skip-link[href="#main"]')).toHaveCount(1);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
    await expect(page.locator('h1').first()).toContainText(pageInfo.heading);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('#year')).toHaveText(String(new Date().getFullYear()));

    const footer = page.locator('.site-footer');
    const footerDetails = [
      contactPage.companyName,
      contactPage.nip && `NIP: ${contactPage.nip}`,
      contactPage.regon && `REGON: ${contactPage.regon}`,
      contactPage.email,
      contactPage.phone,
    ].filter(Boolean);
    for (const detail of footerDetails) {
      await expect(footer).toContainText(detail);
    }
    if (contactPage.email) {
      await expect(footer.locator('a[href^="mailto:"]')).toHaveAttribute(
        'href',
        `mailto:${contactPage.email}`
      );
    }
    if (contactPage.phone) {
      await expect(footer.locator('a[href^="tel:"]')).toHaveAttribute(
        'href',
        `tel:${contactPage.phone.replace(/\s/g, '')}`
      );
    }

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      pageInfo.canonical
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      pageInfo.title
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      pageInfo.canonical
    );
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website');
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image'
    );

    expect(errors).toEqual([]);
  });
}

test('unknown path renders a 404 page with home and search links', async ({ page }) => {
  const response = await page.goto('baza-wiedzy/produkty', { waitUntil: 'load' });

  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle('Nie znaleziono strony (404) | Holimedicine');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
  await expect(page.locator('main#main h1')).toHaveText('Nie znaleźliśmy tej strony');
  await expect(page.locator('main#main a[href="/"]')).toHaveText('Strona główna');
  await expect(page.locator('main#main a[href="/szukaj/"]')).toHaveText(
    'Przejdź do wyszukiwarki'
  );
});

test('skip link is the first tab stop and moves focus to main content', async ({ page }) => {
  await page.goto('./');

  const skipLink = page.locator('a.skip-link');
  await page.keyboard.press('Tab');
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeInViewport();

  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
  await expect(page.locator('main#main')).toBeFocused();
});

test('loads self-hosted variable fonts instead of Google Fonts', async ({ page }) => {
  const fontRequests: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'font' || /fonts\.(googleapis|gstatic)\.com/.test(request.url())) {
      fontRequests.push(request.url());
    }
  });

  await page.goto('./', { waitUntil: 'networkidle' });

  expect(fontRequests.filter((url) => /fonts\.(googleapis|gstatic)\.com/.test(url))).toEqual([]);

  const preloads = page.locator('link[rel="preload"][as="font"]');
  await expect(preloads).toHaveCount(2);
  for (let index = 0; index < 2; index += 1) {
    await expect(preloads.nth(index)).toHaveAttribute('href', /^\/_astro\/.*\.woff2$/);
  }

  const loadedFonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(document.fonts)
      .filter((font) => font.status === 'loaded')
      .map((font) => font.family.replace(/["']/g, ''));
  });
  expect(loadedFonts).toEqual(
    expect.arrayContaining(['Montserrat Variable', 'Public Sans Variable'])
  );
});
