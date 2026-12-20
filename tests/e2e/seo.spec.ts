import { expect, test } from '@playwright/test';
import {
  listEntries,
  listFilmCategories,
  listKnowledgeSections,
  listKnowledgeTopics,
  listPublishedArticles,
} from './support/content';

const articleHref = (article: {
  section: string;
  topic?: string;
  slug: string;
}) =>
  article.topic
    ? `/baza-wiedzy/${article.section}/${article.topic}/${article.slug}/`
    : `/baza-wiedzy/${article.section}/${article.slug}/`;

const knowledgeSections = listKnowledgeSections();
const knowledgeTopics = listKnowledgeTopics();
const publishedArticles = listPublishedArticles();
const draft = listEntries('edukacja').find((entry) => entry.status === 'draft');

test('serves robots.txt pointing at the sitemap', async ({ request }) => {
  const response = await request.get('robots.txt');

  expect(response.status()).toBe(200);
  const body = await response.text();
  expect(body).toContain('User-agent: *');
  expect(body).toContain('Sitemap: https://holimedicine.eu/sitemap-index.xml');
});

test('links a web manifest and touch icon for home-screen shortcuts', async ({ page, request }) => {
  await page.goto('./');

  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    'href',
    '/site.webmanifest'
  );
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    'href',
    '/apple-touch-icon.png'
  );

  const appleTouchIcon = await request.get('apple-touch-icon.png');
  expect(appleTouchIcon.status()).toBe(200);
  expect(appleTouchIcon.headers()['content-type']).toBe('image/png');

  const manifestResponse = await request.get('site.webmanifest');
  expect(manifestResponse.status()).toBe(200);
  const manifest = (await manifestResponse.json()) as {
    icons: Array<{ src: string; sizes: string; purpose?: string }>;
  };

  expect(manifest.icons).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ sizes: '192x192' }),
      expect.objectContaining({ sizes: '512x512' }),
      expect.objectContaining({ sizes: '512x512', purpose: 'maskable' }),
    ])
  );

  for (const icon of manifest.icons) {
    const response = await request.get(icon.src);
    expect(response.status(), icon.src).toBe(200);
    expect(response.headers()['content-type'], icon.src).toBe('image/png');
  }
});

test('sitemap lists indexable pages but not the noindex search page', async ({ request }) => {
  const index = await request.get('sitemap-index.xml');
  expect(index.status()).toBe(200);
  expect(await index.text()).toContain('sitemap-0.xml');

  const sitemap = await request.get('sitemap-0.xml');
  expect(sitemap.status()).toBe(200);
  const urls = await sitemap.text();

  const paths = [
    '/',
    '/baza-wiedzy/',
    '/edukacja/',
    '/przepisy/',
    '/baza-wiedzy/suplementy/',
    ...knowledgeSections
      .filter((section) => !section.href)
      .map((section) => `/baza-wiedzy/${section.slug}/`),
    ...knowledgeTopics.map(
      (topic) => `/baza-wiedzy/${topic.section}/${topic.slug}/`
    ),
    ...listFilmCategories().map(
      (category) => `/baza-wiedzy/kacik-filmowy/${category.slug}/`
    ),
    ...publishedArticles.map(articleHref),
  ];

  for (const path of paths) {
    expect(urls, `sitemap is missing ${path}`).toContain(`https://holimedicine.eu${path}<`);
  }

  expect(urls).not.toContain('/szukaj');

  if (draft) {
    expect(urls).not.toContain(`https://holimedicine.eu${articleHref(draft)}`);
  }
});

test('marks an article page as an article with a canonical URL', async ({ page }) => {
  const article = publishedArticles.find((entry) => entry.hasContent);
  expect(article).toBeTruthy();
  if (!article) return;

  const path = articleHref(article);
  await page.goto(path);

  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    `https://holimedicine.eu${path}`
  );
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute(
    'content',
    'article'
  );
});

test('marks the search page noindex and serves the social preview image', async ({ page, request }) => {
  await page.goto('szukaj/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://holimedicine.eu/szukaj/'
  );

  const image = await request.get('images/og-default.jpg');
  expect(image.status()).toBe(200);
  expect(image.headers()['content-type']).toContain('image/jpeg');
});
