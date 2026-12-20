/**
 * Print interaction shared by article pages and recipe/product modals.
 *
 * Buttons marked with `data-print` call the browser's print dialog. Before the
 * dialog opens, the print-only footer is updated with the current URL so a
 * printed page always carries its source address (including modal deep links),
 * and the “Ten artykuł” QR code is regenerated for that exact URL.
 *
 * A modal `<dialog>` lives in the browser's top layer. Browsers keep top-layer
 * dialogs positioned independently of the page, which can stop long content from
 * paginating cleanly. For the duration of the print, the open dialog is closed
 * and re-shown as a non-modal dialog, then restored to `showModal()` afterwards.
 */

type DialogPrintState = {
  dialog: HTMLDialogElement;
  hash: string;
  scrollTop: number;
};

let dialogPrintState: DialogPrintState | null = null;

/**
 * Window scroll position before printing. Chromium positions `position: fixed`
 * footers relative to the scrolled viewport when paginating, which can push
 * the print footer off the paper; printing from the top avoids it.
 */
let printScroll: { x: number; y: number } | null = null;

const scrollContainerFor = (dialog: HTMLDialogElement) =>
  dialog.querySelector<HTMLElement>(
    '.recipe-modal-scroll, .prod-modal-scroll, .collab-modal-scroll, .profile-modal-scroll'
  );

type RenderSvg = typeof import('uqr').renderSVG;

let renderSvgPromise: Promise<RenderSvg> | null = null;

/**
 * Loads `uqr` as a separate chunk (started on page load / first interaction
 * by `initPrint`) so normal page views do not execute the QR generator, but
 * a `Ctrl/Cmd+P` pressed after load still finds it ready. If the chunk is
 * not ready in time, the build-time article QR remains as a fallback.
 */
const loadRenderSvg = (): Promise<RenderSvg> => {
  renderSvgPromise ??= import('uqr').then((mod) => mod.renderSVG);
  return renderSvgPromise;
};

// Keep these options in sync with `QR_SVG_OPTIONS` in `src/utils/print-qr.ts`.
const ARTICLE_QR_SVG_OPTIONS = {
  ecc: 'M',
  border: 0,
  pixelSize: 1,
  blackColor: '#000000',
  whiteColor: '#ffffff',
} as const;

const updatePrintMeta = async (): Promise<void> => {
  const currentUrl = window.location.href;

  const urlElement = document.querySelector<HTMLElement>('[data-print-url]');
  if (urlElement) urlElement.textContent = currentUrl;

  const pathElement = document.querySelector<HTMLElement>('[data-print-path]');
  if (pathElement) {
    pathElement.textContent = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  }

  const articleUrlElement = document.querySelector<HTMLElement>('[data-print-article-url]');
  if (articleUrlElement) {
    articleUrlElement.textContent = currentUrl.replace(/^https?:\/\//, '');
  }

  // Regenerate the “Ten artykuł” QR for the exact current URL so modal deep
  // links (hash) print correctly; the build-time SVG is the no-JS fallback.
  const articleQrElement = document.querySelector<HTMLElement>('[data-print-article-qr]');
  if (articleQrElement) {
    try {
      const renderSVG = await loadRenderSvg();
      articleQrElement.innerHTML = renderSVG(currentUrl, ARTICLE_QR_SVG_OPTIONS);
    } catch {
      // Keep the build-time QR when the chunk cannot be loaded.
    }
  }
};

const restoreHash = (hash: string) => {
  if (hash && window.location.hash !== hash) {
    window.history.replaceState(null, '', hash);
  }
};

const prepareDialogForPrint = () => {
  if (dialogPrintState) return;

  const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
  if (!dialog) return;

  const scrollContainer = scrollContainerFor(dialog);
  dialogPrintState = {
    dialog,
    hash: window.location.hash,
    scrollTop: scrollContainer?.scrollTop ?? 0,
  };

  // Take the dialog out of the top layer so the print stylesheet can put it in
  // normal flow. `modals.ts` ignores the transient close because the dialog is
  // re-shown before the close event is dispatched.
  dialog.close();
  dialog.show();
  document.body.classList.add('has-open-dialog');
  restoreHash(dialogPrintState.hash);

  if (scrollContainer) scrollContainer.scrollTop = dialogPrintState.scrollTop;
};

const restoreDialogAfterPrint = () => {
  const state = dialogPrintState;
  if (!state) return;
  dialogPrintState = null;

  const { dialog, hash, scrollTop } = state;
  if (!dialog.isConnected) return;

  dialog.close();
  dialog.showModal();
  document.body.classList.add('has-open-dialog');
  restoreHash(hash);

  const scrollContainer = scrollContainerFor(dialog);
  if (scrollContainer) scrollContainer.scrollTop = scrollTop;
};

export function initPrint(): void {
  document.addEventListener('click', async (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (!target.closest('[data-print]')) return;

    await updatePrintMeta();
    window.print();
  });

  window.addEventListener('beforeprint', () => {
    if (!printScroll) printScroll = { x: window.scrollX, y: window.scrollY };
    prepareDialogForPrint();
    void updatePrintMeta();
    // `behavior: 'instant'` overrides the site-wide smooth scrolling so the
    // paginated page starts at the top immediately.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  });

  window.addEventListener('afterprint', () => {
    restoreDialogAfterPrint();
    if (printScroll) {
      const { x, y } = printScroll;
      printScroll = null;
      window.scrollTo({ top: y, left: x, behavior: 'instant' as ScrollBehavior });
    }
  });

  // Warm the QR chunk after load (or on first interaction) so the runtime
  // “Ten artykuł” regeneration is ready when printing starts.
  const warmQrChunk = () => {
    void loadRenderSvg().catch(() => undefined);
  };
  if (document.readyState === 'complete') {
    warmQrChunk();
  } else {
    window.addEventListener('load', warmQrChunk, { once: true });
  }
  window.addEventListener('pointerdown', warmQrChunk, { once: true });
  window.addEventListener('keydown', warmQrChunk, { once: true });

  void updatePrintMeta();
}
