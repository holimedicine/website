import { expect, test, type Locator } from '@playwright/test';
import { readApproachPage } from './support/content';

const approach = readApproachPage();

// The figure's head and feet sit at these fractions of the animation
// frame height (objects are 640x360; stable across all frames).
const FIGURE_HEAD_FRACTION = 0.12;
const FIGURE_FEET_FRACTION = 0.92;

async function figureAlignment(section: Locator) {
  const figureBox = await section.locator('.approach-bg-frame--a').boundingBox();
  const headingBox = await section.locator('.approach-card h3').first().boundingBox();
  const pillarsBox = await section.locator('.approach-pillars').boundingBox();
  if (!figureBox || !headingBox || !pillarsBox) return null;
  return {
    headDelta: figureBox.y + FIGURE_HEAD_FRACTION * figureBox.height - headingBox.y,
    feetDelta:
      figureBox.y +
      FIGURE_FEET_FRACTION * figureBox.height -
      (pillarsBox.y + pillarsBox.height),
  };
}

test('renders the intro left, pillar cards stacked right, and the figure between them', async ({
  page,
}) => {
  await page.goto('./');
  const section = page.locator('#podejscie');
  await section.scrollIntoViewIfNeeded();

  await expect(section.locator('.approach-intro .eyebrow')).toHaveText(approach.eyebrow);
  await expect(section.locator('.approach-intro h2')).toHaveText(approach.heading);

  const cards = section.locator('.approach-card');
  await expect(cards).toHaveCount(approach.pillars.length);
  for (const [index, pillar] of approach.pillars.entries()) {
    await expect(cards.nth(index).locator('h3')).toHaveText(pillar.title);
    await expect(cards.nth(index).locator('p')).toHaveText(pillar.body);
  }

  // The section breaks out of the centered container to the full viewport
  // width, like the "O nas" carousel.
  const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth);
  const sectionBox = await section.boundingBox();
  expect(sectionBox).not.toBeNull();
  expect(sectionBox!.x).toBeCloseTo(0, 0);
  expect(sectionBox!.width).toBeGreaterThanOrEqual(viewportWidth - 1);
  expect(sectionBox!.width).toBeLessThanOrEqual(viewportWidth + 20);

  // Cards form a single vertical stack in the right column.
  const boxes = await Promise.all(
    approach.pillars.map((_, index) => cards.nth(index).boundingBox())
  );
  for (const box of boxes) expect(box).not.toBeNull();
  for (let index = 1; index < boxes.length; index += 1) {
    expect(boxes[index]!.y).toBeGreaterThan(boxes[index - 1]!.y + boxes[index - 1]!.height - 1);
    expect(boxes[index]!.x).toBeCloseTo(boxes[0]!.x, 0);
  }

  // The animated figure sits behind the section, centered in the gap
  // between the intro column and the card column.
  const figure = section.locator('.approach-bg-frame--a');
  await expect
    .poll(() => figure.evaluate((el) => getComputedStyle(el).backgroundImage))
    .toContain('holistic-figure-sprite.webp');
  await expect(section.locator('[data-approach-bg]')).toHaveAttribute('aria-hidden', 'true');

  const introBox = await section.locator('.approach-intro').boundingBox();
  const figureBox = await figure.boundingBox();
  expect(introBox).not.toBeNull();
  expect(figureBox).not.toBeNull();
  expect(figureBox!.x).toBeLessThan(boxes[0]!.x);
  const figureCenterX = figureBox!.x + figureBox!.width / 2;
  expect(figureCenterX).toBeGreaterThan(introBox!.x + introBox!.width);
  expect(figureCenterX).toBeLessThan(boxes[0]!.x);

  // The intro column (eyebrow, heading, paragraphs) starts on the
  // hero/nav content edge (the 1200px .hero-grid box) and ends at 47% of
  // the viewport width. Tolerances cover the difference between 100vw
  // and the client width when a classic scrollbar is present.
  const containerLeft = await page.locator('.hero-grid').evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return rect.left + parseFloat(getComputedStyle(el).paddingLeft);
  });
  expect(Math.abs(introBox!.x - containerLeft)).toBeLessThanOrEqual(16);
  const eyebrowBox = await section.locator('.approach-intro .eyebrow').boundingBox();
  expect(eyebrowBox).not.toBeNull();
  expect(Math.abs(eyebrowBox!.x - introBox!.x)).toBeLessThanOrEqual(2);
  expect(Math.abs(introBox!.x + introBox!.width - 0.47 * viewportWidth)).toBeLessThanOrEqual(16);

  // The figure layer fades out radially into the page background.
  const mask = await figure.evaluate((img) => {
    const style = getComputedStyle(img);
    return style.webkitMaskImage || style.maskImage;
  });
  expect(mask).toContain('radial-gradient');

  // The static poster is only shown under reduced motion.
  await expect(section.locator('.approach-bg-img--poster')).toBeHidden();

  // The figure is sized so its head lands on the first pillar heading and
  // its feet on the bottom of the pillar column.
  await expect
    .poll(async () => Math.abs((await figureAlignment(section))?.headDelta ?? Infinity))
    .toBeLessThanOrEqual(14);
  await expect
    .poll(async () => Math.abs((await figureAlignment(section))?.feetDelta ?? Infinity))
    .toBeLessThanOrEqual(14);

  // Pillar cards are 17% transparent.
  await expect(cards.first()).toHaveCSS('background-color', 'rgba(255, 255, 255, 0.83)');
});

test('aligns the about heading with the hero text edge without changing the carousel', async ({
  page,
}) => {
  await page.goto('./');

  const heroLeft = await page.locator('.hero-grid').evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return rect.left + parseFloat(getComputedStyle(el).paddingLeft);
  });
  const headingBox = await page.locator('#o-nas .section-head').boundingBox();
  expect(headingBox).not.toBeNull();
  expect(Math.abs(headingBox!.x - heroLeft)).toBeLessThanOrEqual(16);

  // The carousel inside still breaks out to the full viewport width.
  const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth);
  const carouselBox = await page.locator('#o-nas .about-carousel').boundingBox();
  expect(carouselBox).not.toBeNull();
  expect(carouselBox!.x).toBeCloseTo(0, 0);
  expect(carouselBox!.width).toBeGreaterThanOrEqual(viewportWidth - 1);
  expect(carouselBox!.width).toBeLessThanOrEqual(viewportWidth + 20);
});

test('scrubs the figure rotation with scroll and holds still at rest', async ({ page }) => {
  await page.goto('./');
  const section = page.locator('#podejscie');
  const figure = section.locator('.approach-bg-frame--a');
  await section.scrollIntoViewIfNeeded();

  const progress = () =>
    section.evaluate((el) => parseFloat(el.style.getPropertyValue('--approach-progress') || '0'));

  // Position inside the 30-frame sprite as a fraction of its full range:
  // 0 is the first frame, 1 the last.
  const frameFraction = () =>
    figure.evaluate((el) => {
      const raw = getComputedStyle(el).backgroundPositionY;
      if (raw.trim().endsWith('%')) return parseFloat(raw) / 100;
      const height = el.getBoundingClientRect().height;
      return height > 0 ? -parseFloat(raw) / (29 * height) : 0;
    });

  const scrollToRatio = (ratio: number) =>
    page.evaluate((value) => {
      const el = document.getElementById('podejscie');
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const top =
        window.scrollY + rect.top - window.innerHeight * (1 - value) + rect.height * value;
      window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
    }, ratio);

  await scrollToRatio(0.15);
  await expect.poll(async () => Math.abs((await progress()) - 0.15)).toBeLessThanOrEqual(0.03);
  const earlyFraction = await frameFraction();

  await scrollToRatio(0.85);
  await expect.poll(async () => Math.abs((await progress()) - 0.85)).toBeLessThanOrEqual(0.03);
  const lateFraction = await frameFraction();

  // Scrolling down advances the rotation, capped at one third of the
  // full sequence (frame 10 of 30).
  expect(earlyFraction).toBeGreaterThanOrEqual(0);
  expect(lateFraction).toBeGreaterThan(earlyFraction);
  expect(lateFraction).toBeLessThanOrEqual(10 / 29 + 0.02);

  // Between frames the top layer crossfades instead of slicing across a
  // frame boundary.
  const mixOpacity = await section
    .locator('.approach-bg-frame--b')
    .evaluate((el) => parseFloat(getComputedStyle(el).opacity));
  expect(mixOpacity).toBeGreaterThan(0.05);
  expect(mixOpacity).toBeLessThan(0.98);

  // Without scrolling, the figure holds still: the sprite position does
  // not drift over time.
  const atRest = await frameFraction();
  await page.waitForTimeout(600);
  expect(await frameFraction()).toBeCloseTo(atRest, 0);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('shows the static poster instead of the animated figure', async ({ page }) => {
    await page.goto('./');
    const section = page.locator('#podejscie');
    await section.scrollIntoViewIfNeeded();

    await expect(section.locator('.approach-bg-frame--a')).toBeHidden();
    const poster = section.locator('.approach-bg-img--poster');
    await expect
      .poll(() => poster.evaluate((img) => (img as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  });
});

test.describe('small phone', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('stacks the intro above the pillar cards without horizontal overflow', async ({
    page,
  }) => {
    await page.goto('./');
    const section = page.locator('#podejscie');
    await section.scrollIntoViewIfNeeded();

    const introBox = await section.locator('.approach-intro').boundingBox();
    const cards = section.locator('.approach-card');
    const firstCardBox = await cards.first().boundingBox();
    expect(introBox).not.toBeNull();
    expect(firstCardBox).not.toBeNull();
    expect(firstCardBox!.y).toBeGreaterThanOrEqual(introBox!.y + introBox!.height - 1);
    expect(firstCardBox!.x).toBeGreaterThanOrEqual(introBox!.x - 1);
    expect(firstCardBox!.x + firstCardBox!.width).toBeLessThanOrEqual(375);

    // The animation is a backdrop layer behind the cards, centered on the
    // card column, and sized to it like on desktop.
    const bgPosition = await section
      .locator('[data-approach-bg]')
      .evaluate((el) => getComputedStyle(el).position);
    expect(bgPosition).toBe('absolute');

    const pillarsBox = await section.locator('.approach-pillars').boundingBox();
    const figureBox = await section.locator('.approach-bg-frame--a').boundingBox();
    expect(pillarsBox).not.toBeNull();
    expect(figureBox).not.toBeNull();
    const figureCenterX = figureBox!.x + figureBox!.width / 2;
    expect(figureCenterX).toBeGreaterThanOrEqual(pillarsBox!.x);
    expect(figureCenterX).toBeLessThanOrEqual(pillarsBox!.x + pillarsBox!.width);

    // Bring the cards into view first so their scroll-reveal translate
    // has settled before comparing bounding boxes.
    await cards.first().scrollIntoViewIfNeeded();
    await expect
      .poll(async () => Math.abs((await figureAlignment(section))?.headDelta ?? Infinity))
      .toBeLessThanOrEqual(14);
    await expect
      .poll(async () => Math.abs((await figureAlignment(section))?.feetDelta ?? Infinity))
      .toBeLessThanOrEqual(14);

    await expect(cards.first()).toHaveCSS('background-color', 'rgba(255, 255, 255, 0.83)');
  });
});
