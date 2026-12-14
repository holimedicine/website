import { expect, test } from '@playwright/test';
import {
  listEntries,
  listFilmCategories,
  listKnowledgeSections,
  listKnowledgeTopics,
  listPublishedArticles,
  readKnowledgePage,
} from './support/content';

const sections = listKnowledgeSections();
const topics = listKnowledgeTopics();
const articles = listEntries('edukacja');
const published = listPublishedArticles();
const knowledgePage = readKnowledgePage();
const filmCategories = listFilmCategories();

const articleHref = (article: (typeof articles)[number]) =>
  article.topic
    ? `/baza-wiedzy/${article.section}/${article.topic}/${article.slug}/`
    : `/baza-wiedzy/${article.section}/${article.slug}/`;

test('a flat section lists its articles in order and marks drafts', async ({ page }) => {
  const section = sections.find((candidate) => candidate.slug === 'styl-zycia');
  expect(section).toBeTruthy();
  if (!section) return;

  const entries = articles
    .filter((article) => article.section === section.slug)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'pl'));

  await page.goto(`baza-wiedzy/${section.slug}/`);

  const cards = page.locator('.kb-card');
  await expect(cards).toHaveCount(entries.length);
  await expect(cards.locator('h3')).toHaveText(entries.map((entry) => entry.title));

  for (const [index, entry] of entries.entries()) {
    const card = cards.nth(index);
    if (entry.status === 'draft') {
      await expect(card.locator('.kb-card-soon')).toHaveText('Wkrótce');
      await expect(card).not.toHaveAttribute('href', /.+/);
    } else {
      await expect(card).toHaveAttribute('href', articleHref(entry));
    }
  }
});

test('the reading corner filters books by tag', async ({ page }) => {
  const section = sections.find((candidate) => candidate.slug === 'kacik-czytelniczy');
  expect(section).toBeTruthy();
  if (!section) return;

  const entries = articles
    .filter((article) => article.section === section.slug)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'pl'));
  const tags = [
    ...new Set(
      entries.map((entry) => entry.tag).filter((tag): tag is string => Boolean(tag))
    ),
  ];
  expect(tags.length).toBeGreaterThan(1);

  await page.goto(`baza-wiedzy/${section.slug}/`);

  const chips = page.locator('.kb-tag-chip');
  await expect(chips).toHaveCount(tags.length + 1);
  await expect(chips).toHaveText(['Wszystkie', ...tags]);

  const allCards = page.locator('.kb-card');
  await expect(allCards).toHaveCount(entries.length);

  for (const tag of tags) {
    await chips.filter({ hasText: tag }).click();

    const tagged = entries.filter((entry) => entry.tag === tag);
    const visibleCards = page.locator('.kb-card:visible');
    await expect(visibleCards).toHaveCount(tagged.length);
    await expect(visibleCards.locator('h3')).toHaveText(
      tagged.map((entry) => entry.title)
    );
    await expect(page.locator('.kb-tag-status')).toHaveText(
      `Pokazano ${tagged.length} z ${entries.length}`
    );
  }

  await chips.filter({ hasText: 'Wszystkie' }).click();
  await expect(page.locator('.kb-card:visible')).toHaveCount(entries.length);
});

test('the film corner lists its categories as image tiles', async ({ page }) => {
  const section = sections.find((candidate) => candidate.slug === 'kacik-filmowy');
  expect(section).toBeTruthy();
  if (!section) return;

  expect(filmCategories.length).toBeGreaterThan(0);

  await page.goto(`baza-wiedzy/${section.slug}/`);

  const tiles = page.locator('.kb-video-category-tile');
  await expect(tiles).toHaveCount(filmCategories.length);
  await expect(tiles.locator('.kb-video-category-title')).toHaveText(
    filmCategories.map((category) => category.title)
  );

  const items = page.locator('.kb-video-category-item');
  await expect(items).toHaveCount(filmCategories.length);
  await expect(page.locator('.kb-video-category-note')).toHaveText(
    filmCategories.map((category) => category.tileNote ?? '')
  );

  for (const [index, category] of filmCategories.entries()) {
    const tile = tiles.nth(index);
    await expect(tile).toHaveAttribute(
      'href',
      `/baza-wiedzy/${section.slug}/${category.slug}/`
    );
    await expect(tile.locator('.kb-video-category-image')).toHaveAttribute(
      'src',
      /_astro\//
    );
    if (category.tag) {
      await expect(tile.locator('.kb-video-category-tag')).toHaveText(category.tag);
    }
  }
});

test('the film corner filters categories by tag', async ({ page }) => {
  const section = sections.find((candidate) => candidate.slug === 'kacik-filmowy');
  expect(section).toBeTruthy();
  if (!section) return;

  const tags = [
    ...new Set(
      filmCategories
        .map((category) => category.tag)
        .filter((tag): tag is string => Boolean(tag))
    ),
  ];
  expect(tags.length).toBeGreaterThan(1);

  await page.goto(`baza-wiedzy/${section.slug}/`);

  const chips = page.locator('.kb-tag-chip');
  await expect(chips).toHaveCount(tags.length + 1);
  await expect(chips).toHaveText(['Wszystkie', ...tags]);

  const allItems = page.locator('.kb-video-category-item');
  await expect(allItems).toHaveCount(filmCategories.length);

  for (const tag of tags) {
    await chips.filter({ hasText: tag }).click();

    const tagged = filmCategories.filter((category) => category.tag === tag);
    const visibleItems = page.locator('.kb-video-category-item:visible');
    await expect(visibleItems).toHaveCount(tagged.length);
    await expect(visibleItems.locator('.kb-video-category-title')).toHaveText(
      tagged.map((category) => category.title)
    );
    await expect(page.locator('.kb-tag-status')).toHaveText(
      `Pokazano ${tagged.length} z ${filmCategories.length}`
    );
  }

  await chips.filter({ hasText: 'Wszystkie' }).click();
  await expect(page.locator('.kb-video-category-item:visible')).toHaveCount(
    filmCategories.length
  );
});

test('a film category page opens with its title and preparation state', async ({
  page,
}) => {
  const category = filmCategories[0];
  expect(category).toBeTruthy();
  if (!category) return;

  await page.goto(`baza-wiedzy/kacik-filmowy/${category.slug}/`);

  await expect(page.locator('.page-header h1')).toHaveText(category.title);
  await expect(page.locator('.kb-breadcrumbs')).toContainText('Kącik filmowy');

  if (!category.hasContent) {
    await expect(page.locator('.kb-empty')).toContainText('w przygotowaniu');
  }
});

test('the health-by-systems section groups articles under topic headings', async ({ page }) => {
  const section = sections.find((candidate) => candidate.slug === 'uklady');
  expect(section).toBeTruthy();
  if (!section) return;

  const sectionTopics = topics.filter((topic) => topic.section === section.slug);
  const populatedTopics = sectionTopics.filter((topic) =>
    articles.some((article) => article.topic === topic.slug)
  );
  const emptyTopics = sectionTopics.filter(
    (topic) => !articles.some((article) => article.topic === topic.slug)
  );

  await page.goto(`baza-wiedzy/${section.slug}/`);

  const groups = page.locator('.kb-topic-section');
  await expect(groups).toHaveCount(populatedTopics.length);
  await expect(groups.locator('.kb-topic-title')).toHaveText(
    populatedTopics.map((topic) => topic.title)
  );

  for (const [index, topic] of populatedTopics.entries()) {
    const topicEntries = articles
      .filter((article) => article.topic === topic.slug)
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'pl'));
    const group = groups.nth(index);

    const cards = group.locator('.kb-card');
    await expect(cards).toHaveCount(topicEntries.length);
    await expect(cards.locator('h3')).toHaveText(
      topicEntries.map((entry) => entry.title)
    );

    for (const [cardIndex, entry] of topicEntries.entries()) {
      const card = cards.nth(cardIndex);
      if (entry.status === 'draft') {
        await expect(card.locator('.kb-card-soon')).toHaveText('Wkrótce');
        await expect(card).not.toHaveAttribute('href', /.+/);
      } else {
        await expect(card).toHaveAttribute('href', articleHref(entry));
      }
    }
  }

  if (emptyTopics.length > 0) {
    await expect(page.locator('.kb-topic-pending')).toContainText(
      emptyTopics.map((topic) => topic.title).join(', ')
    );
  }
});

test('the health-by-systems topics flow in three, two and one columns', async ({ page }) => {
  const section = sections.find((candidate) => candidate.slug === 'uklady');
  expect(section).toBeTruthy();
  if (!section) return;

  await page.goto(`baza-wiedzy/${section.slug}/`);

  const grid = page.locator('.kb-topic-sections');
  const columns = () =>
    grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length);

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect.poll(columns).toBe(3);

  await page.setViewportSize({ width: 900, height: 900 });
  await expect.poll(columns).toBe(2);

  await page.setViewportSize({ width: 700, height: 900 });
  await expect.poll(columns).toBe(1);
});

test('a topic page lists its articles', async ({ page }) => {
  const topic = topics.find((candidate) => candidate.slug === 'nerwowy');
  expect(topic).toBeTruthy();
  if (!topic) return;

  const topicArticles = articles
    .filter((article) => article.topic === topic.slug)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'pl'));

  await page.goto(`baza-wiedzy/${topic.section}/${topic.slug}/`);

  const cards = page.locator('.kb-card');
  await expect(cards).toHaveCount(topicArticles.length);
  await expect(cards.locator('h3')).toHaveText(
    topicArticles.map((article) => article.title)
  );
});

test('an empty topic shows the preparation message', async ({ page }) => {
  const topic = topics.find(
    (candidate) => !articles.some((article) => article.topic === candidate.slug)
  );
  expect(topic).toBeTruthy();
  if (!topic) return;

  await page.goto(`baza-wiedzy/${topic.section}/${topic.slug}/`);

  await expect(page.locator('.kb-empty')).toContainText('w przygotowaniu');
});

test('an article page shows the title, author, content and breadcrumbs', async ({ page }) => {
  const article = published.find((entry) => entry.hasContent && entry.section === 'uklady');
  expect(article).toBeTruthy();
  if (!article) return;

  await page.goto(articleHref(article));

  await expect(page.locator('.page-header h1')).toHaveText(article.title);
  await expect(page.locator('.kb-article-meta')).toContainText(article.author ?? '');
  await expect(page.locator('.kb-article-content')).not.toBeEmpty();
  await expect(page.locator('.kb-disclaimer')).toHaveText(knowledgePage.disclaimer);

  const breadcrumbs = page.locator('.kb-breadcrumbs li');
  await expect(breadcrumbs.first()).toContainText('Baza wiedzy');
  await expect(breadcrumbs.last().locator('[aria-current="page"]')).toHaveText(
    article.title
  );
});

test('the article header lines up with the reading column on wide screens', async ({
  page,
}) => {
  const article = published.find((entry) => entry.hasContent);
  expect(article).toBeTruthy();
  if (!article) return;

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(articleHref(article));

  const header = await page.locator('.page-header h1').boundingBox();
  const body = await page.locator('.kb-article-content').boundingBox();

  expect(header).not.toBeNull();
  expect(body).not.toBeNull();
  expect(header!.x).toBeCloseTo(body!.x, 0);
});

test('a draft article has no public page', async ({ page }) => {
  const draft = articles.find((entry) => entry.status === 'draft');
  expect(draft).toBeTruthy();
  if (!draft) return;

  const response = await page.goto(articleHref(draft));
  expect(response?.status()).toBe(404);
});
