/**
 * Apple-style peek carousel for the "O nas" tiles with an infinite loop:
 * clone tiles are added at both ends (last tile before the first, the
 * rest after the last) and the scroll position wraps by one full set
 * whenever it crosses a clone boundary, which is visually seamless.
 * Mouse drag, arrows, dots and ArrowLeft/ArrowRight keys move between
 * tiles and never hit an end. Touch scrolling stays native. A drag past
 * a small threshold suppresses the click that would otherwise open a
 * profile tile's popup.
 *
 * On narrow screens the tiles stack vertically: clones are removed and
 * horizontal movement is disabled.
 */
export function initAboutCarousel(root: Document = document): void {
  const carousel = root.querySelector<HTMLElement>('.about-carousel');
  const scrollerElement = carousel?.querySelector<HTMLElement>('.about-layout');
  if (!carousel || !scrollerElement) return;
  const scroller: HTMLElement = scrollerElement;

  // Visual order differs from DOM order on desktop (CSS `order`).
  const realTiles = () =>
    Array.from(scroller.querySelectorAll<HTMLElement>('.about-tile:not([data-clone])')).sort(
      (a, b) =>
        Number(getComputedStyle(a).order) - Number(getComputedStyle(b).order) ||
        a.offsetLeft - b.offsetLeft
    );

  let tiles = realTiles();
  if (tiles.length === 0) return;

  const prevButton = carousel.querySelector<HTMLButtonElement>('[data-about-prev]');
  const nextButton = carousel.querySelector<HTMLButtonElement>('[data-about-next]');
  const dotsWrap = carousel.querySelector<HTMLElement>('[data-about-dots]');

  carousel.classList.add('has-js');

  let clones: HTMLElement[] = [];
  let loopEnabled = false;
  let loopLo = 0; // scrollLeft where the first real tile starts
  let loopStep = 0; // tile width + gap
  let loopSpan = 0; // one full set: tiles.length * loopStep

  const step = () => {
    const gap = Number.parseFloat(getComputedStyle(scroller).columnGap) || 0;
    return (tiles[0]?.getBoundingClientRect().width ?? 0) + gap;
  };

  const maxScroll = () => scroller.scrollWidth - scroller.clientWidth;

  /** Map any scroll position into [loopLo - loopStep, loopLo + loopSpan). */
  const normalizeRange = (pos: number): number => {
    if (!loopEnabled || loopSpan <= 0) return pos;
    const low = loopLo - loopStep;
    let rel = (pos - low) % loopSpan;
    if (rel < 0) rel += loopSpan;
    return low + rel;
  };

  const syncLoop = (preservePage?: number) => {
    tiles = realTiles();
    const horizontal = getComputedStyle(scroller).flexDirection === 'row';

    if (!horizontal || tiles.length < 2) {
      clones.forEach((clone) => clone.remove());
      clones = [];
      loopEnabled = false;
      return;
    }

    if (clones.length === 0) {
      const orders = tiles.map((tile) => Number(getComputedStyle(tile).order));
      const minOrder = Math.min(...orders);
      const maxOrder = Math.max(...orders);

      const makeClone = (tile: HTMLElement, order: number): HTMLElement => {
        const clone = tile.cloneNode(true) as HTMLElement;
        clone.dataset.clone = '';
        clone.setAttribute('aria-hidden', 'true');
        clone.setAttribute('inert', '');
        clone.style.order = String(order);
        if (clone.id) clone.removeAttribute('id');
        clone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
        return clone;
      };

      const headClone = makeClone(tiles[tiles.length - 1] as HTMLElement, minOrder - 1);
      scroller.prepend(headClone);
      clones.push(headClone);

      // A full extra set at the end keeps the first clone's start
      // position reachable within the maximum scroll offset.
      tiles.forEach((tile, index) => {
        const clone = makeClone(tile, maxOrder + 1 + index);
        scroller.appendChild(clone);
        clones.push(clone);
      });
    }

    void tiles[0]?.offsetWidth;
    loopStep = step();
    loopSpan = loopStep * tiles.length;
    loopLo = (tiles[0]?.offsetLeft ?? 0) - scroller.offsetLeft;
    loopEnabled = loopSpan > 0;
    if (loopEnabled) {
      scroller.scrollLeft = loopLo + (preservePage ?? 0) * loopStep;
    }
  };

  /** Non-loop page count (stacked layout keeps dots hidden anyway). */
  const restPageCount = () => {
    const size = step();
    const max = maxScroll();
    if (size <= 0 || max <= 4) return 1;
    return Math.min(tiles.length, Math.ceil(max / size) + 1);
  };

  const currentPage = () => {
    if (loopEnabled && loopSpan > 0 && loopStep > 0) {
      let rel = (scroller.scrollLeft - loopLo) % loopSpan;
      if (rel < 0) rel += loopSpan;
      return Math.round(rel / loopStep) % tiles.length;
    }
    const size = step();
    const pages = restPageCount();
    if (size <= 0 || pages <= 1) return 0;
    if (scroller.scrollLeft >= maxScroll() - 4) return pages - 1;
    return Math.min(pages - 1, Math.max(0, Math.round(scroller.scrollLeft / size)));
  };

  // While a programmatic smooth scroll is in flight, wrapping is deferred
  // until it arrives at its target; normalizing mid-animation would fight
  // the animation at clone boundaries.
  let scrollTarget: number | null = null;

  function goTo(page: number): void {
    if (loopEnabled && loopSpan > 0) {
      const base = loopLo + page * loopStep;
      const candidates = [base - loopSpan, base, base + loopSpan];
      const current = scroller.scrollLeft;
      const target = candidates.reduce((best, candidate) =>
        Math.abs(candidate - current) < Math.abs(best - current) ? candidate : best
      );
      scrollTarget = target;
      scroller.scrollTo({ left: target, behavior: 'smooth' });
      window.setTimeout(() => {
        if (scrollTarget === target) {
          scrollTarget = null;
          const normalized = normalizeRange(scroller.scrollLeft);
          if (Math.abs(normalized - scroller.scrollLeft) > 1) {
            scroller.scrollLeft = normalized;
          }
          update();
        }
      }, 1500);
      return;
    }
    const last = restPageCount() - 1;
    const target = Math.min(last, Math.max(0, page));
    scroller.scrollTo({ left: Math.min(target * step(), maxScroll()), behavior: 'smooth' });
  }

  let dots: HTMLButtonElement[] = [];
  const buildDots = () => {
    dots = [];
    if (!dotsWrap) return;
    dotsWrap.replaceChildren();
    const pages = loopEnabled ? tiles.length : restPageCount();
    for (let i = 0; i < pages; i += 1) {
      const tile = tiles[Math.min(i, tiles.length - 1)];
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'about-dot';
      dot.dataset.aboutDot = String(i);
      dot.setAttribute(
        'aria-label',
        `Pokaż ekran: ${tile?.dataset.aboutLabel ?? `ekran ${i + 1}`}`
      );
      dot.addEventListener('click', () => goTo(i));
      dotsWrap.appendChild(dot);
      dots.push(dot);
    }
  };

  const update = () => {
    const page = currentPage();
    dots.forEach((dot, i) => {
      dot.classList.toggle('is-active', i === page);
      if (i === page) {
        dot.setAttribute('aria-current', 'true');
      } else {
        dot.removeAttribute('aria-current');
      }
    });
    if (loopEnabled) {
      // The loop has no ends, so the arrows never disable.
      if (prevButton) prevButton.disabled = false;
      if (nextButton) nextButton.disabled = false;
    } else {
      if (prevButton) prevButton.disabled = scroller.scrollLeft <= 4;
      if (nextButton) nextButton.disabled = scroller.scrollLeft >= maxScroll() - 4;
    }
  };

  syncLoop();
  buildDots();
  prevButton?.addEventListener('click', () => goTo(currentPage() - 1));
  nextButton?.addEventListener('click', () => goTo(currentPage() + 1));

  let dragging = false;
  scroller.addEventListener('scroll', () => {
    if (loopEnabled && !dragging) {
      if (scrollTarget !== null) {
        if (Math.abs(scroller.scrollLeft - scrollTarget) <= 2) {
          scrollTarget = null;
          const normalized = normalizeRange(scroller.scrollLeft);
          if (Math.abs(normalized - scroller.scrollLeft) > 1) {
            scroller.scrollLeft = normalized;
          }
        }
      } else {
        const normalized = normalizeRange(scroller.scrollLeft);
        if (Math.abs(normalized - scroller.scrollLeft) > 1) {
          scroller.scrollLeft = normalized;
        }
      }
    }
    update();
  }, { passive: true });
  scroller.addEventListener('wheel', () => { scrollTarget = null; }, { passive: true });

  window.addEventListener('resize', () => {
    const page = currentPage();
    syncLoop(page);
    buildDots();
    update();
  });

  scroller.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goTo(currentPage() - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goTo(currentPage() + 1);
    }
  });

  let startX = 0;
  let startScroll = 0;
  let suppressClick = false;

  scroller.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' || event.button !== 0) return;
    // Narrow screens stack the tiles vertically — no horizontal drag there.
    if (getComputedStyle(scroller).flexDirection !== 'row') return;
    dragging = true;
    scrollTarget = null;
    startX = event.clientX;
    startScroll = scroller.scrollLeft;
  });

  scroller.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const deltaX = event.clientX - startX;
    if (Math.abs(deltaX) > 6) {
      // Capture only after a real drag starts, so a plain click still
      // reaches the tile button underneath.
      if (!scroller.hasPointerCapture(event.pointerId)) {
        scroller.setPointerCapture(event.pointerId);
      }
      scroller.classList.add('is-dragging');
      const desired = startScroll - deltaX;
      scroller.scrollLeft = loopEnabled ? normalizeRange(desired) : desired;
    }
  });

  const endDrag = (event: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    if (Math.abs(event.clientX - startX) > 6) suppressClick = true;
    scroller.classList.remove('is-dragging');
  };
  scroller.addEventListener('pointerup', endDrag);
  scroller.addEventListener('pointercancel', endDrag);

  scroller.addEventListener(
    'click',
    (event) => {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    },
    true
  );

  update();
}
