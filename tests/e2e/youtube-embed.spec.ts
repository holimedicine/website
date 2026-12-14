import { expect, test } from '@playwright/test';
import { listFilmCategories, listPublishedArticles } from './support/content';

type VideoEmbed = {
  id: string;
  title: string;
  description: string | undefined;
};

const parseVideoEmbeds = (body: string): VideoEmbed[] =>
  [...body.matchAll(/<YouTube\b([^>]*)\/>/g)]
    .map(([, attributes]) => {
      const id = attributes.match(/\bid="([^"]*)"/)?.[1];
      const title = attributes.match(/\btitle="([^"]*)"/)?.[1];
      const description = attributes.match(/\bdescription="([^"]*)"/)?.[1];
      return id && title ? { id, title, description } : null;
    })
    .filter((video): video is VideoEmbed => video !== null);

type PageWithVideos = {
  path: string;
  videos: VideoEmbed[];
};

const articlesWithVideos: PageWithVideos[] = listPublishedArticles()
  .map((article) => ({
    path: `baza-wiedzy/${article.section}/${article.topic ? `${article.topic}/` : ''}${article.slug}/`,
    videos: parseVideoEmbeds(article.body ?? ''),
  }))
  .filter(({ videos }) => videos.length > 0);

const filmCategoriesWithVideos: PageWithVideos[] = listFilmCategories()
  .map((category) => ({
    path: `baza-wiedzy/kacik-filmowy/${category.slug}/`,
    videos: parseVideoEmbeds(category.body ?? ''),
  }))
  .filter(({ videos }) => videos.length > 0);

const pagesWithVideos = [...articlesWithVideos, ...filmCategoriesWithVideos];

test('renders every YouTube component as a lazy nocookie player with a fallback link', async ({
  page,
}) => {
  test.skip(pagesWithVideos.length === 0, 'No pages contain YouTube embeds.');

  for (const { path, videos } of pagesWithVideos) {
    await page.goto(path);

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

      if (video.description) {
        await expect(player.locator('.youtube-embed-description')).toHaveText(video.description);
      } else {
        await expect(player.locator('.youtube-embed-description')).toHaveCount(0);
      }

      const ratio = await player.locator('.youtube-embed-frame').evaluate((element) => {
        const { width, height } = element.getBoundingClientRect();
        return width / height;
      });
      expect(ratio).toBeCloseTo(16 / 9, 1);
    }
  }
});
