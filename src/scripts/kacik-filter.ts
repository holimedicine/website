const ACTIVE_CLASS = 'is-active';

/**
 * Filters the cards of a "Kącik" section by their `data-tag` value.
 * Progressive enhancement: without JavaScript every card stays visible.
 */
export function initKacikFilter() {
  const filter = document.querySelector<HTMLElement>('.kb-tag-filter');
  const grid = document.querySelector<HTMLElement>('[data-tag-grid]');
  if (!filter || !grid) return;

  const chips = Array.from(
    filter.querySelectorAll<HTMLButtonElement>('[data-tag-filter]')
  );
  const cards = Array.from(
    grid.querySelectorAll<HTMLElement>('.kb-card[data-tag], .kb-video-category-item[data-tag]')
  );
  const status = document.querySelector<HTMLElement>('[data-tag-status]');
  if (chips.length === 0 || cards.length === 0) return;

  const apply = (selected: string) => {
    let visible = 0;

    for (const card of cards) {
      const matches = selected === 'all' || card.dataset.tag === selected;
      card.hidden = !matches;
      if (matches) visible += 1;
    }

    for (const chip of chips) {
      const active = chip.dataset.tagFilter === selected;
      chip.classList.toggle(ACTIVE_CLASS, active);
      chip.setAttribute('aria-pressed', String(active));
    }

    if (status) {
      status.textContent = `Pokazano ${visible} z ${cards.length}`;
    }
  };

  for (const chip of chips) {
    chip.addEventListener('click', () => apply(chip.dataset.tagFilter ?? 'all'));
  }

  apply('all');
}
