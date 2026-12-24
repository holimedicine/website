/**
 * Sizing and scroll-scrubbing for the decorative figure behind the homepage
 * approach ("#podejscie") section, following the pattern popularized by
 * product pages that play an animation tied to scrolling instead of time:
 * the figure only moves while the page scrolls, and holds still at rest.
 *
 * Sizing: the figure in the source animation (640x360) spans roughly from
 * 12% (top of the head) to 92% (soles of the feet) of the frame height in
 * every frame. On layout we measure the first pillar heading and the bottom
 * of the pillar column, then set the frame height and vertical center so
 * the head lands on the heading and the feet on the column bottom. This
 * keeps the alignment exact at any viewport width and runs even when the
 * user prefers reduced motion.
 *
 * Scrubbing: the frame shown comes from a vertical sprite of all source
 * frames. Scroll progress (the section's travel through the viewport,
 * 0..1) is written to --approach-progress with a light smoothing lerp;
 * the stylesheet maps it onto the first third of the sprite (frames 0-10
 * of 30), crossfading between neighbouring whole frames, so one full
 * scroll through the section rotates the figure by at most one third of
 * a turn — forward on the way down, backward on the way up, and frozen
 * whenever the page is not scrolling. Nothing runs while the section is
 * off-screen or under reduced motion.
 */
export function initApproachParallax(root: Document = document): void {
  const section = root.querySelector<HTMLElement>('#podejscie');
  const layer = section?.querySelector<HTMLElement>('[data-approach-bg]');
  if (!section || !layer) return;

  const FIGURE_HEAD_FRACTION = 0.12;
  const FIGURE_FEET_FRACTION = 0.92;

  const layout = section.querySelector<HTMLElement>('.approach-layout');
  const pillars = section.querySelector<HTMLElement>('.approach-pillars');
  const firstHeading = section.querySelector<HTMLElement>('.approach-card h3');

  // Offset within the layout box, ignoring transforms: the pillar cards
  // carry a scroll-reveal translateY(18px) transition, and measuring with
  // getBoundingClientRect during that animation would bake the transient
  // shift into the figure alignment permanently.
  const offsetWithinLayout = (el: HTMLElement) => {
    let top = 0;
    let node: HTMLElement | null = el;
    while (node && node !== layout) {
      top += node.offsetTop;
      node = node.offsetParent as HTMLElement | null;
    }
    return top;
  };

  const fitFigure = () => {
    if (!layout || !pillars || !firstHeading) return;
    const headingTop = offsetWithinLayout(firstHeading);
    const pillarsBottom = offsetWithinLayout(pillars) + pillars.offsetHeight;
    const span = pillarsBottom - headingTop;
    if (span <= 0) return;
    const imageHeight = span / (FIGURE_FEET_FRACTION - FIGURE_HEAD_FRACTION);
    const imageTop = headingTop - FIGURE_HEAD_FRACTION * imageHeight;
    section.style.setProperty('--approach-img-height', `${imageHeight.toFixed(1)}px`);
    section.style.setProperty(
      '--approach-img-center-y',
      `${(imageTop + imageHeight / 2).toFixed(1)}px`
    );
  };

  if (layout) {
    new ResizeObserver(fitFigure).observe(layout);
  }
  window.addEventListener('resize', fitFigure);
  void document.fonts?.ready.then(fitFigure);
  fitFigure();

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const SMOOTHING = 0.2;
  let inView = false;
  let animating = false;
  let targetProgress = 0;
  let currentProgress = 0;

  const measureTarget = () => {
    const rect = section.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const travel = viewportHeight + rect.height;
    if (travel <= 0) return;
    targetProgress = Math.min(
      1,
      Math.max(0, (viewportHeight - rect.top) / travel)
    );
  };

  // The scrub range covers frames 0..10 of the 30-frame sprite (one third
  // of the sequence). Fractional positions crossfade between the two
  // neighbouring whole frames instead of slicing across a frame boundary.
  const MAX_FRAME = 10;
  const applyProgress = () => {
    section.style.setProperty('--approach-progress', currentProgress.toFixed(4));
    const frameFloat = currentProgress * MAX_FRAME;
    const frameA = Math.min(MAX_FRAME, Math.floor(frameFloat));
    const frameB = Math.min(MAX_FRAME, frameA + 1);
    section.style.setProperty('--approach-frame-a', String(frameA));
    section.style.setProperty('--approach-frame-b', String(frameB));
    section.style.setProperty(
      '--approach-frame-mix',
      (frameA === frameB ? 0 : frameFloat - frameA).toFixed(4)
    );
  };

  const tick = () => {
    if (!inView) {
      animating = false;
      return;
    }
    const delta = targetProgress - currentProgress;
    if (Math.abs(delta) < 0.001) {
      currentProgress = targetProgress;
      applyProgress();
      animating = false;
      return;
    }
    currentProgress += delta * SMOOTHING;
    applyProgress();
    window.requestAnimationFrame(tick);
  };

  const schedule = () => {
    if (animating) return;
    animating = true;
    window.requestAnimationFrame(tick);
  };

  const onScroll = () => {
    if (!inView) return;
    measureTarget();
    schedule();
  };

  const observer = new IntersectionObserver(
    (entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      if (inView) {
        measureTarget();
        schedule();
      }
    },
    { threshold: 0 }
  );
  observer.observe(section);

  window.addEventListener('scroll', onScroll, { passive: true });
  measureTarget();
  schedule();
}
