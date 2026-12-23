import { expect, test, type Locator } from '@playwright/test';
import { listPublishedArticles, type ContentEntry } from './support/content';

type ImageBlock = {
  src?: string;
  alt?: string;
  caption?: string;
  layout: string;
};

type IconTag = {
  preset?: string;
  src?: string;
  label?: string;
};

const attr = (attributes: string, name: string): string | undefined =>
  attributes.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];

/** Matches `<Obraz ... />` across line breaks, as Keystatic formats props. */
const parseImageBlocks = (body: string): ImageBlock[] =>
  [...body.matchAll(/<Obraz\b([^>]*)\/>/g)].map(([, attributes]) => ({
    src: attr(attributes, 'src'),
    alt: attr(attributes, 'alt'),
    caption: attr(attributes, 'caption'),
    layout: attr(attributes, 'layout') ?? 'full',
  }));

const parseIcons = (body: string): IconTag[] =>
  [...body.matchAll(/<Ikona\b([^>]*)\/>/g)].map(([, attributes]) => ({
    preset: attr(attributes, 'preset'),
    src: attr(attributes, 'src'),
    label: attr(attributes, 'label'),
  }));

const parseMarkdownImages = (body: string): { alt: string; src: string; title?: string }[] =>
  [...body.matchAll(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g)].map(
    ([, alt, src, title]) => ({ alt, src, title })
  );

const articlePath = (article: ContentEntry) =>
  `baza-wiedzy/${article.section}/${article.topic ? `${article.topic}/` : ''}${article.slug}/`;

const isPassthroughImage = (src: string) => /\.(svg|gif)(?:$|[?#])/i.test(src);

/**
 * Raster images are optimized into `_astro/` with a `srcset`; SVG/GIF pass
 * through as-is (Astro may inline a small one as a data URI) and external URLs
 * keep their address.
 */
const expectContentImage = async (img: Locator, src: string) => {
  if (/^https?:/i.test(src)) {
    await expect(img).toHaveAttribute('src', src);
    return;
  }

  if (isPassthroughImage(src)) {
    await expect(img).toHaveAttribute('src', /^(?:_astro\/|data:image\/)/);
    return;
  }

  await expect(img).toHaveAttribute('src', /_astro\//);
  await expect(img).toHaveAttribute('srcset', /_astro\//);
};

const articlesWithIcons = listPublishedArticles()
  .map((article) => ({ article, icons: parseIcons(article.body ?? '') }))
  .filter(({ icons }) => icons.length > 0);

const articlesWithImages = listPublishedArticles()
  .map((article) => ({ article, images: parseImageBlocks(article.body ?? '') }))
  .filter(({ images }) => images.length > 0);

const articlesWithMarkdownImages = listPublishedArticles()
  .map((article) => ({ article, images: parseMarkdownImages(article.body ?? '') }))
  .filter(({ images }) => images.length > 0);

test('renders every Ikona component inline with a preset SVG or an uploaded icon', async ({
  page,
}) => {
  test.skip(articlesWithIcons.length === 0, 'No published articles contain icons.');

  for (const { article, icons } of articlesWithIcons) {
    await page.goto(articlePath(article));

    // Scope to the article body: the disclaimer box below it also uses ContentIcon.
    const rendered = page.locator('.kb-article-content .content-icon');
    await expect(rendered).toHaveCount(icons.length);

    for (const [index, icon] of icons.entries()) {
      const element = rendered.nth(index);
      const label = icon.label?.trim();

      if (icon.src) {
        await expect(element).toHaveJSProperty('tagName', 'IMG');
        await expect(element).toHaveAttribute('alt', label ?? '');
        await expect(element).toHaveAttribute('src', /^(?:_astro\/|data:image\/)/);
      } else {
        await expect(element.locator('svg')).toHaveCount(1);

        if (label) {
          await expect(element).toHaveAttribute('role', 'img');
          await expect(element).toHaveAttribute('aria-label', label);
        } else {
          await expect(element).toHaveAttribute('aria-hidden', 'true');
        }
      }
    }
  }
});

test('renders every Obraz block as a figure with alt text, caption and layout', async ({
  page,
}) => {
  test.skip(articlesWithImages.length === 0, 'No published articles contain image blocks.');

  for (const { article, images } of articlesWithImages) {
    await page.goto(articlePath(article));

    const rendered = page.locator('figure.content-image');
    await expect(rendered).toHaveCount(images.length);

    for (const [index, image] of images.entries()) {
      const figure = rendered.nth(index);
      const img = figure.locator('img');

      await expect(img).toHaveAttribute('alt', image.alt ?? '');
      await expect(img).toHaveAttribute('loading', 'lazy');
      await expect(img).toHaveAttribute('decoding', 'async');
      await expect(figure).toHaveClass(new RegExp(`content-image--${image.layout}`));

      if (image.src) {
        await expectContentImage(img, image.src);
      }

      const caption = image.caption?.trim();
      if (caption) {
        await expect(figure.locator('figcaption')).toHaveText(caption);
      } else {
        await expect(figure.locator('figcaption')).toHaveCount(0);
      }
    }
  }
});

test('renders native Markdown images with lazy loading and a visible caption', async ({ page }) => {
  test.skip(
    articlesWithMarkdownImages.length === 0,
    'No published articles contain Markdown images.'
  );

  for (const { article, images } of articlesWithMarkdownImages) {
    await page.goto(articlePath(article));

    const rendered = page.locator('.content-image-inline img');
    await expect(rendered).toHaveCount(images.length);

    for (const [index, image] of images.entries()) {
      const img = rendered.nth(index);

      await expect(img).toHaveAttribute('alt', image.alt);
      await expect(img).toHaveAttribute('loading', 'lazy');
      await expect(img).toHaveAttribute('decoding', 'async');
      await expectContentImage(img, image.src);

      const wrapper = page.locator('.content-image-inline').nth(index);
      const title = image.title?.trim();
      if (title) {
        await expect(wrapper.locator('.content-image-inline-caption')).toHaveText(title);
      }
    }
  }
});
