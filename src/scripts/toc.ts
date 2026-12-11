/**
 * Article table of contents (TOC).
 *
 * The widget is progressive enhancement: its markup ships hidden and this
 * module builds the list from the headings of the rendered article body, so it
 * always matches the MDX content and Astro's generated heading IDs. Only
 * articles that are at least one viewport tall and have enough headings show it.
 */

const CONTENT_SELECTOR = '.kb-article-content';
const HEADING_SELECTOR = 'h2, h3';
const MIN_HEADINGS = 3;
const MIN_HEIGHT_RATIO = 1;
const ACTIVE_OFFSET = 24;
const DESKTOP_QUERY = '(min-width: 1280px)';

type ArticleHeading = {
  id: string;
  level: 2 | 3;
  element: HTMLHeadingElement;
};

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const collectHeadings = (content: HTMLElement): ArticleHeading[] =>
  Array.from(content.querySelectorAll<HTMLHeadingElement>(HEADING_SELECTOR))
    .filter(
      (element) =>
        element.id.trim().length > 0 && (element.textContent ?? '').trim().length > 0
    )
    .map((element) => ({
      id: element.id,
      level: element.tagName === 'H3' ? 3 : 2,
      element,
    }));

export function initTableOfContents(): void {
  const root = document.querySelector<HTMLElement>('[data-toc]');
  if (!root) return;

  const content = document.querySelector<HTMLElement>(CONTENT_SELECTOR);
  const button = root.querySelector<HTMLButtonElement>('[data-toc-toggle]');
  const panel = root.querySelector<HTMLElement>('[data-toc-panel]');
  const nav = root.querySelector<HTMLElement>('.article-toc-nav');
  const list = root.querySelector<HTMLOListElement>('[data-toc-list]');
  if (!content || !button || !panel || !nav || !list) return;

  const desktopQuery = window.matchMedia(DESKTOP_QUERY);
  const isDesktop = () => desktopQuery.matches;

  const headings = collectHeadings(content);
  if (headings.length < MIN_HEADINGS) return;

  const links = new Map<string, HTMLAnchorElement>();
  const activeByDefault = headings[0];
  let activeId = '';
  let frame = 0;

  const ensureActiveLinkVisible = () => {
    if (panel.hidden) return;

    const link = links.get(activeId);
    if (!link) return;

    const top = link.offsetTop;
    const bottom = top + link.offsetHeight;
    if (top < nav.scrollTop) {
      nav.scrollTo({ top: Math.max(0, top - 8), behavior: 'auto' });
    } else if (bottom > nav.scrollTop + nav.clientHeight) {
      nav.scrollTo({ top: bottom - nav.clientHeight + 8, behavior: 'auto' });
    }
  };

  const updateActiveHeading = () => {
    frame = 0;

    const siteNav = document.querySelector<HTMLElement>('.nav');
    const offset = (siteNav?.getBoundingClientRect().height ?? 0) + ACTIVE_OFFSET;
    let current = activeByDefault;

    for (const heading of headings) {
      if (heading.element.getBoundingClientRect().top - offset <= 0) {
        current = heading;
      }
    }

    if (current.id === activeId) return;

    activeId = current.id;
    for (const [id, link] of links) {
      if (id === activeId) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    ensureActiveLinkVisible();
  };

  const scheduleActiveUpdate = () => {
    if (frame) return;
    frame = window.requestAnimationFrame(updateActiveHeading);
  };

  const setOpen = (open: boolean) => {
    const label = open ? 'Zwiń spis treści' : 'Spis treści';
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', label);
    button.title = label;
    panel.hidden = !open;

    if (open) {
      updateActiveHeading();
      ensureActiveLinkVisible();
    }
  };

  const jumpTo = (heading: ArticleHeading) => {
    const hash = `#${heading.id}`;
    if (window.location.hash !== hash) {
      window.history.pushState(null, '', hash);
    }

    heading.element.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });

    if (!heading.element.hasAttribute('tabindex')) {
      heading.element.tabIndex = -1;
    }
    heading.element.focus({ preventScroll: true });
  };

  for (const heading of headings) {
    const item = document.createElement('li');
    item.className = `article-toc-item article-toc-item--h${heading.level}`;

    const link = document.createElement('a');
    link.className = 'article-toc-link';
    link.href = `#${heading.id}`;
    link.textContent = (heading.element.textContent ?? '').trim();
    link.addEventListener('click', (event) => {
      event.preventDefault();
      jumpTo(heading);
      if (!isDesktop()) setOpen(false);
    });

    item.append(link);
    list.append(item);
    links.set(heading.id, link);
  }

  let lastEligible = false;
  let lastDesktop = false;

  const syncVisibility = () => {
    const tallEnough =
      content.getBoundingClientRect().height >=
      window.innerHeight * MIN_HEIGHT_RATIO;
    const eligible = headings.length >= MIN_HEADINGS && tallEnough;
    const desktop = isDesktop();

    root.hidden = !eligible;

    if (!eligible) {
      setOpen(false);
    } else if (!lastEligible || lastDesktop !== desktop) {
      // Default state follows the layout, not a stored preference: the sidebar
      // is open on wide screens whereas the overlay starts collapsed.
      setOpen(desktop);
    }

    lastEligible = eligible;
    lastDesktop = desktop;

    if (eligible) scheduleActiveUpdate();
  };

  button.addEventListener('click', () => {
    setOpen(panel.hasAttribute('hidden'));
  });

  document.addEventListener('click', (event) => {
    if (panel.hidden || isDesktop()) return;

    const target = event.target;
    if (target instanceof Node && root.contains(target)) return;
    setOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || panel.hidden || isDesktop()) return;

    setOpen(false);
    button.focus({ preventScroll: true });
  });

  window.addEventListener('scroll', scheduleActiveUpdate, { passive: true });
  window.addEventListener(
    'resize',
    () => {
      syncVisibility();
      scheduleActiveUpdate();
    },
    { passive: true }
  );
  window.addEventListener('load', () => {
    syncVisibility();
    scheduleActiveUpdate();
  });
  window.addEventListener('popstate', scheduleActiveUpdate);
  desktopQuery.addEventListener('change', () => {
    syncVisibility();
    scheduleActiveUpdate();
  });

  if ('ResizeObserver' in window) {
    new ResizeObserver(syncVisibility).observe(content);
  }

  syncVisibility();
}
