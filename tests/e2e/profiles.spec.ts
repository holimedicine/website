import { expect, test } from '@playwright/test';
import { readAboutPage } from './support/content';

const about = readAboutPage();
const slugifyProfileName = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
const dialogId = (name: string) => `profil-${slugifyProfileName(name)}`;

test('renders one profile card per doctor with a five-line bio and "Czytaj więcej"', async ({
  page,
}) => {
  await page.goto('./');

  const cards = page.locator('#o-nas .profile-card:not([data-clone])');
  await expect(cards).toHaveCount(about.profiles.length);

  for (let index = 0; index < about.profiles.length; index += 1) {
    const profile = about.profiles[index];
    const card = cards.nth(index);

    await expect(card.locator('h3')).toHaveText(profile.name);
    await expect(card.locator('.role')).toHaveText(profile.role);
    await expect(card.locator('.profile-card-bio')).toHaveCSS('-webkit-line-clamp', '5');
    await expect(card.locator('.profile-card-more')).toHaveText('Czytaj więcej →');
    await expect(card.locator('.profile-card-open')).toHaveAttribute(
      'aria-controls',
      dialogId(profile.name)
    );

    if (profile.photo) {
      const portrait = card.locator('.profile-card-photo img');
      await expect(portrait).toHaveAttribute('src', /_astro\//);
      await expect(portrait).toHaveAttribute('alt', profile.photoAlt ?? '');
    } else {
      const initials = profile.name
        .split(/\s+/)
        .map((part) => part.charAt(0))
        .join('');
      await expect(card.locator('.profile-card-photo--empty')).toContainText(initials);
    }
  }
});

test('lays out the three objects in one row: first card, mission with couple photo, last card', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('./');

  const cards = page.locator('#o-nas .profile-card:not([data-clone])');
  const aboutMain = page.locator('#o-nas .about-main:not([data-clone])');
  const mission = page.locator('#o-nas .about-main:not([data-clone]) .mission');
  const couplePhoto = page.locator(
    '#o-nas .about-main:not([data-clone]) .couple-photo-wrap'
  );
  await expect(cards.first()).toBeVisible();
  await expect(aboutMain).toBeVisible();
  await expect(mission).toBeVisible();
  await expect(couplePhoto).toBeVisible();

  const firstCardBox = await cards.first().boundingBox();
  const secondCardBox = await cards.nth(1).boundingBox();
  const aboutMainBox = await aboutMain.boundingBox();
  const missionBox = await mission.boundingBox();
  const couplePhotoBox = await couplePhoto.boundingBox();
  expect(firstCardBox).not.toBeNull();
  expect(secondCardBox).not.toBeNull();
  expect(aboutMainBox).not.toBeNull();
  expect(missionBox).not.toBeNull();
  expect(couplePhotoBox).not.toBeNull();

  // The center block is a single tile matching the profile cards' width and
  // height, with the mission and the couple photo inside it.
  expect(Math.abs(aboutMainBox!.height - firstCardBox!.height)).toBeLessThan(2);
  expect(Math.abs(aboutMainBox!.height - secondCardBox!.height)).toBeLessThan(2);
  expect(Math.abs(aboutMainBox!.width - firstCardBox!.width)).toBeLessThan(2);
  expect(Math.abs(aboutMainBox!.width - secondCardBox!.width)).toBeLessThan(2);
  expect(missionBox!.y).toBeGreaterThanOrEqual(aboutMainBox!.y);
  expect(couplePhotoBox!.y + couplePhotoBox!.height).toBeLessThanOrEqual(
    aboutMainBox!.y + aboutMainBox!.height
  );

  // First card on the left, center block in the middle, last card on the right.
  expect(firstCardBox!.x).toBeLessThan(missionBox!.x);
  expect(secondCardBox!.x).toBeGreaterThan(missionBox!.x);
  expect(Math.abs(secondCardBox!.x - missionBox!.x)).toBeGreaterThan(
    Math.abs(firstCardBox!.x - missionBox!.x) / 2
  );

  // All three tiles start in the same row.
  expect(Math.abs(firstCardBox!.y - aboutMainBox!.y)).toBeLessThan(4);
  expect(Math.abs(secondCardBox!.y - aboutMainBox!.y)).toBeLessThan(4);

  // The mission text sits above the couple photo in the center column.
  expect(couplePhotoBox!.y).toBeGreaterThan(missionBox!.y);
  expect(couplePhotoBox!.x).toBeGreaterThan(firstCardBox!.x);
  expect(couplePhotoBox!.x).toBeLessThan(secondCardBox!.x);
});

test('stacks the tiles vertically on narrow screens: wspólny, Donat, Natalia', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./');

  const main = page.locator('#o-nas .about-main');
  const cards = page.locator('#o-nas .profile-card:not([data-clone])');
  await expect(main).toBeVisible();
  await expect(cards.first()).toBeVisible();
  await expect(cards.nth(1)).toBeVisible();
  await expect(page.locator('#o-nas .about-dot')).toBeHidden();
  await expect(page.locator('#o-nas [data-clone]')).toHaveCount(0);

  const mainBox = await main.boundingBox();
  const firstCardBox = await cards.first().boundingBox();
  const secondCardBox = await cards.nth(1).boundingBox();
  expect(mainBox).not.toBeNull();
  expect(firstCardBox).not.toBeNull();
  expect(secondCardBox).not.toBeNull();

  // Top to bottom: wspólny, then the two profile cards in content order.
  expect(firstCardBox!.y).toBeGreaterThan(mainBox!.y + mainBox!.height);
  expect(secondCardBox!.y).toBeGreaterThan(firstCardBox!.y + firstCardBox!.height);
  expect(Math.abs(firstCardBox!.x - mainBox!.x)).toBeLessThan(2);
  expect(Math.abs(secondCardBox!.x - mainBox!.x)).toBeLessThan(2);
  expect(Math.abs(firstCardBox!.width - mainBox!.width)).toBeLessThan(2);
});

test('scales profile photos proportionally with the window on narrow screens', async ({
  page,
}) => {
  await page.setViewportSize({ width: 699, height: 1000 });
  await page.goto('./');

  const profilePhoto = page
    .locator('#o-nas .profile-card:not([data-clone]) .profile-card-photo img')
    .first();
  await expect(profilePhoto).toBeVisible();
  const wideBox = await profilePhoto.boundingBox();
  expect(wideBox).not.toBeNull();

  await page.setViewportSize({ width: 400, height: 900 });
  await page.waitForTimeout(300);
  const narrowBox = await profilePhoto.boundingBox();
  expect(narrowBox).not.toBeNull();

  // The Donat tile photo shrinks with the window instead of staying put.
  expect(narrowBox!.width).toBeLessThan(wideBox!.width * 0.75);

  const couplePhoto = page.locator('#o-nas .couple-photo-wrap img');
  const coupleBox = await couplePhoto.boundingBox();
  expect(coupleBox).not.toBeNull();
  expect(coupleBox!.width).toBeLessThan(wideBox!.width);
});

test('keeps the horizontal rail between 700px and 1000px without enlarging tiles', async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await page.goto('./');

  const main = page.locator('#o-nas .about-main:not([data-clone])');
  const cards = page.locator('#o-nas .profile-card:not([data-clone])');
  await expect(main).toBeVisible();
  await expect(page.locator('#o-nas .about-dot')).toHaveCount(3);

  const mainBox = await main.boundingBox();
  const firstCardBox = await cards.first().boundingBox();
  const secondCardBox = await cards.nth(1).boundingBox();
  expect(mainBox).not.toBeNull();
  expect(firstCardBox).not.toBeNull();
  expect(secondCardBox).not.toBeNull();

  // One row, desktop order, and tiles shrink proportionally (2.5 visible).
  expect(Math.abs(firstCardBox!.y - mainBox!.y)).toBeLessThan(4);
  expect(Math.abs(secondCardBox!.y - mainBox!.y)).toBeLessThan(4);
  expect(firstCardBox!.x).toBeLessThan(mainBox!.x);
  expect(secondCardBox!.x).toBeGreaterThan(mainBox!.x);
  expect(mainBox!.width).toBeLessThan(340);
});

test('loops between tiles with the arrows and dots', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('./');

  const scroller = page.locator('#o-nas .about-layout');
  const prev = page.locator('#o-nas .about-arrow--prev');
  const next = page.locator('#o-nas .about-arrow--next');
  const dots = page.locator('#o-nas .about-dot');
  await expect(dots).toHaveCount(3);
  await expect(page.locator('#o-nas [data-clone]')).toHaveCount(4);
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true');
  // The loop has no ends, so neither arrow ever disables.
  await expect(prev).toBeEnabled();
  await expect(next).toBeEnabled();

  const columnGap = await scroller.evaluate((el) => getComputedStyle(el).columnGap);
  expect(columnGap).toBe('5px');

  await next.click();
  await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true');
  await expect
    .poll(() => scroller.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(50);

  await next.click();
  await expect(dots.nth(2)).toHaveAttribute('aria-current', 'true');

  // Forward past the last tile wraps back to the first.
  await next.click();
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true');

  // Backward from the first tile wraps to the last.
  await prev.click();
  await expect(dots.nth(2)).toHaveAttribute('aria-current', 'true');

  await dots.nth(1).click();
  await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true');
});

test('drags the tile rail with the mouse without opening a popup', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('./');

  const scroller = page.locator('#o-nas .about-layout');
  await scroller.scrollIntoViewIfNeeded();
  const box = await page.locator('#o-nas .profile-card:not([data-clone])').first().boundingBox();
  expect(box).not.toBeNull();

  const startX = box!.x + box!.width / 2;
  const startY = box!.y + Math.min(box!.height / 2, 200);
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX - 320, startY, { steps: 12 });
  await page.mouse.up();

  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(50);
  await expect(page.locator('dialog.profile-modal[open]')).toHaveCount(0);
});

test('opens a profile popup from the card and shows the full bio with its gallery', async ({
  page,
}) => {
  const profile = about.profiles.find((entry) => entry.gallery.length > 0);
  test.skip(!profile, 'No profile has a gallery yet.');

  await page.goto('./');

  const card = page
    .locator('#o-nas .profile-card:not([data-clone])')
    .filter({ has: page.locator('h3', { hasText: profile!.name }) });
  await card.click();

  const dialog = page.locator(`#${dialogId(profile!.name)}`);
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('h2')).toHaveText(profile!.name);
  await expect(dialog.locator('.profile-modal-role')).toHaveText(profile!.role);
  await expect(dialog.locator('.profile-modal-bio')).toContainText(
    profile!.bio.replace(/\s+/g, ' ').trim().slice(0, 60)
  );

  const items = dialog.locator('.profile-gallery-item');
  await expect(items).toHaveCount(profile!.gallery.length);
  const galleryImage = items.first().locator('img');
  await expect(galleryImage).toHaveAttribute('src', /_astro\//);
  await expect(galleryImage).toHaveAttribute('alt', profile!.gallery[0].alt ?? '');

  const documentedIndex = profile!.gallery.findIndex((entry) => entry.document);
  if (documentedIndex >= 0) {
    const documentLink = items.nth(documentedIndex).locator('figcaption a');
    await expect(documentLink).toHaveAttribute('href', profile!.gallery[documentedIndex].document!);
    await expect(documentLink).toHaveAttribute('target', '_blank');
    await expect(documentLink).toContainText('Otwórz dokument (PDF)');
  }
  await expect(page).toHaveURL(new RegExp(`#${dialogId(profile!.name)}$`));

  await dialog.locator('.profile-modal-close').click();
  await expect(dialog).not.toBeVisible();
  await expect(page).not.toHaveURL(/#/);
});

test('shows the personal portrait between the name and the bio, separate from the gallery', async ({
  page,
}) => {
  const profile = about.profiles.find((entry) => entry.photo);
  test.skip(!profile, 'No profile has a personal photo yet.');

  await page.goto(`./#${dialogId(profile!.name)}`);

  const dialog = page.locator(`#${dialogId(profile!.name)}`);
  await expect(dialog).toBeVisible();

  const portrait = dialog.locator('.profile-modal-photo img');
  await expect(portrait).toHaveAttribute('src', /_astro\//);
  await expect(portrait).toHaveAttribute('alt', profile!.photoAlt ?? '');

  const headingBox = await dialog.locator('h2').boundingBox();
  const portraitBox = await portrait.boundingBox();
  const bioBox = await dialog.locator('.profile-modal-bio').boundingBox();
  expect(headingBox).not.toBeNull();
  expect(portraitBox).not.toBeNull();
  expect(bioBox).not.toBeNull();
  expect(portraitBox!.y).toBeGreaterThan(headingBox!.y);
  expect(bioBox!.y).toBeGreaterThan(portraitBox!.y);

  const galleryAlts = await dialog
    .locator('.profile-gallery-item img')
    .evaluateAll((images) => images.map((image) => image.getAttribute('alt') ?? ''));
  expect(galleryAlts).toEqual(profile!.gallery.map((entry) => entry.alt ?? ''));
});

test('closes a profile popup with Escape', async ({ page }) => {
  await page.goto('./');

  await page.locator('#o-nas .profile-card:not([data-clone])').first().click();

  const dialog = page.locator('dialog.profile-modal').first();
  await expect(dialog).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
});

test('opens a profile popup from a hash deep link', async ({ page }) => {
  const profile = about.profiles[0];
  test.skip(!profile, 'No profiles were found in the about content.');

  await page.goto(`./#${dialogId(profile.name)}`);

  const dialog = page.locator(`#${dialogId(profile.name)}`);
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('h2')).toHaveText(profile.name);
});
