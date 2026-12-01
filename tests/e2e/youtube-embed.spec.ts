import { expect, test } from '@playwright/test';
import { listPublishedArticles } from './support/content';

type VideoEmbed = {
  id: string;
  title: string;
};

const parseVideoEmbeds = (body: string): VideoEmbed[] =>
  [...body.matchAll(/<YouTube\b([^>]*)\/>/g)]
    .map(([, attributes]) => {
      const id = attributes.match(/\bid="([^"]*)"/)?.[1];
      const title = attributes.match(/\btitle="([^"]*)"/)?.[1];
      return id && title ? { id, title } : null;
    })
    .filter((video): video is VideoEmbed => video !== null);

const articlesWithVideos = listPublishedArticles()
  .map((article) => ({ article, videos: parseVideoEmbeds(article.body ?? '') }))
  .filter(({ videos }) => videos.length > 0);

const articlePath = (article: (typeof articlesWithVideos)[number]['article']) =>
  `baza-wiedzy/${article.section}/${article.topic ? `${article.topic}/` : ''}${article.slug}/`;

test('renders every YouTube component as a lazy nocookie player with a fallback link', async ({
  page,
}) => {
  test.skip(articlesWithVideos.length === 0, 'No published articles contain YouTube embeds.');

  for (const { article, videos } of articlesWithVideos) {
    await page.goto(articlePath(article));

    const players = page.locator('.youtube-embed');
    await expect(players).toHaveCount(videos.length);

    for (const [index, video] of videos.entries()) {
      const player = players.nth(index);
      const iframe = player.locator('iframe');

      await expect(iframe).toHaveAttribute(
        'src',
        `https://www.youtube-nocookie.com/embed/${video.id}`
      );
      await expect(iframe).toHaveAttribute('title', video.title);
      await expect(iframe).toHaveAttribute('loading', 'lazy');
      await expect(iframe).toHaveAttribute('allowfullscreen', '');
      await expect(player.locator('.youtube-embed-caption a')).toHaveAttribute(
        'href',
        `https://www.youtube.com/watch?v=${video.id}`
      );

      const ratio = await player.locator('.youtube-embed-frame').evaluate((element) => {
        const { width, height } = element.getBoundingClientRect();
        return width / height;
      });
      expect(ratio).toBeCloseTo(16 / 9, 1);
    }
  }
});
