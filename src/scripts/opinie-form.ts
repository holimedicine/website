const SUCCESS_TEXT =
  'Dziękujemy za opinię! Prześlemy ją do moderacji — po akceptacji pojawi się na stronie. Zwykle trwa to do kilku dni.';

/** Client-side wiring for the opinion form on /opinie/. */
export function initOpinieForm(): void {
  const form = document.getElementById('opinie-form') as HTMLFormElement | null;
  if (!form || form.dataset.initialized === 'true') return;
  form.dataset.initialized = 'true';

  const status = form.querySelector<HTMLElement>('[data-opinie-status]');
  const ratingOutput = form.querySelector<HTMLElement>('[data-rating-output]');
  const endpoint = form.dataset.endpoint ?? '';
  const fallbackEmail = form.dataset.fallbackEmail ?? '';

  form.querySelectorAll<HTMLInputElement>('input[name="rating"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      if (ratingOutput) ratingOutput.textContent = `Wybrano: ${radio.value}/5`;
    });
  });

  const showStatus = (text: string, isError: boolean) => {
    if (!status) return;
    status.textContent = text;
    status.classList.toggle('form-status-error', isError);
    status.hidden = false;
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const payload = {
      firstName: String(data.get('firstName') ?? ''),
      lastName: String(data.get('lastName') ?? ''),
      email: String(data.get('email') ?? ''),
      rating: Number(data.get('rating') ?? 0),
      body: String(data.get('body') ?? ''),
      usedService: data.get('usedService') === 'on',
      acceptTerms: data.get('acceptTerms') === 'on',
      consentRodo: data.get('consentRodo') === 'on',
      company: String(data.get('company') ?? ''),
    };

    if (endpoint) {
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        form.reset();
        if (ratingOutput) ratingOutput.textContent = 'Wybrano: 5/5';
        showStatus(SUCCESS_TEXT, false);
      } catch {
        showStatus(
          'Nie udało się wysłać opinii. Spróbuj ponownie za chwilę albo napisz do nas e-mailem.',
          true
        );
      }
      return;
    }

    // No endpoint configured (static production build before a form backend
    // exists): hand the opinion to the visitor's mail client instead of
    // silently dropping it. The gabinet moderates it manually in Keystatic.
    const subject = encodeURIComponent('Opinia do moderacji — holimedicine.eu');
    const lines = [
      `Imię i nazwisko: ${payload.firstName} ${payload.lastName}`,
      `E-mail: ${payload.email}`,
      `Ocena: ${payload.rating}/5`,
      '',
      payload.body,
      '',
      'Oświadczenie o skorzystaniu z usług: TAK',
      'Akceptacja Regulaminu opinii: TAK',
      'Zgoda RODO i na publikację (imię + inicjał): TAK',
    ];
    showStatus(SUCCESS_TEXT, false);
    window.location.href = `mailto:${fallbackEmail}?subject=${subject}&body=${encodeURIComponent(lines.join('\n'))}`;
  });
}
