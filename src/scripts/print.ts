/**
 * Print interaction shared by article pages and recipe/product modals.
 *
 * Buttons marked with `data-print` call the browser's print dialog. Before the
 * dialog opens, the print-only footer is updated with the current URL so a
 * printed page always carries its source address (including modal deep links).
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

const updatePrintMeta = () => {
  const urlElement = document.querySelector<HTMLElement>('[data-print-url]');
  if (urlElement) urlElement.textContent = window.location.href;

  const pathElement = document.querySelector<HTMLElement>('[data-print-path]');
  if (pathElement) {
    pathElement.textContent = `${window.location.pathname}${window.location.search}${window.location.hash}`;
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
  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (!target.closest('[data-print]')) return;

    updatePrintMeta();
    window.print();
  });

  window.addEventListener('beforeprint', () => {
    if (!printScroll) printScroll = { x: window.scrollX, y: window.scrollY };
    prepareDialogForPrint();
    updatePrintMeta();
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

  updatePrintMeta();
}
