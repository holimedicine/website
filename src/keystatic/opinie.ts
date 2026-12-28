import { collection, fields, singleton } from '@keystatic/core';
import { eyebrowField, headingField, slugTitle } from './fields';

export const opiniePage = singleton({
  label: 'Opinie — strona',
  path: 'src/content/opinie-page/',
  format: { data: 'json' },
  schema: {
    eyebrow: eyebrowField('Opinie pacjentów'),
    heading: headingField('Zobacz, co mówią osoby, które u nas były'),
    lead: fields.text({
      label: 'Wstęp',
      description: 'Widoczny pod nagłówkiem na stronie głównej i na stronie /opinie/.',
      multiline: true,
      defaultValue: '',
    }),
    ownHeading: fields.text({
      label: 'Nagłówek kolumny opinii własnych (/opinie/)',
      defaultValue: 'Opinie na naszej stronie',
    }),
    externalHeading: fields.text({
      label: 'Nagłówek sekcji portali zewnętrznych',
      defaultValue: 'Opinie na ZnanyLekarz',
    }),
    externalLead: fields.text({
      label: 'Opis sekcji portali zewnętrznych',
      multiline: true,
      defaultValue: 'Możesz też zostawić opinię na ZnanyLekarz.',
    }),
    externalLabel: fields.text({
      label: 'Etykieta przycisku do portalu',
      defaultValue: 'Profil na ZnanyLekarz',
    }),
    externalUrl: fields.text({
      label: 'Adres profilu na portalu (opcjonalnie)',
      description:
        'Pełny adres https://… profilu gabinetu, np. na ZnanyLekarz. Puste pole ukrywa przycisk do portalu.',
      validation: {
        pattern: {
          regex: /^(|https:\/\/.+)$/,
          message: 'Wklej poprawny adres zaczynający się od https:// albo zostaw puste.',
        },
      },
    }),
    moderationNote: fields.text({
      label: 'Nota o moderacji',
      description: 'Krótka informacja o moderacji opinii, widoczna przy opiniach i formularzu.',
      multiline: true,
      defaultValue: 'Zasady opisuje Regulamin opinii.',
    }),
    emptyText: fields.text({
      label: 'Tekst pustego stanu',
      description: 'Pokazywany, gdy nie ma jeszcze żadnych opublikowanych opinii.',
      multiline: true,
      defaultValue:
        'Pierwsze opinie na naszej stronie już wkrótce. Bądź pierwszym głosem — podziel się swoją opinią w formularzu poniżej.',
    }),
    addReviewLabel: fields.text({
      label: 'Etykieta przycisku dodawania opinii',
      defaultValue: 'Dodaj swoją opinię',
    }),
    allReviewsLabel: fields.text({
      label: 'Etykieta linku do wszystkich opinii',
      defaultValue: 'Zobacz wszystkie opinie',
    }),
    formHeading: fields.text({
      label: 'Nagłówek formularza',
      defaultValue: 'Zostaw swoją opinię',
    }),
  },
});

export const opinie = collection({
  label: 'Opinie pacjentów',
  slugField: 'authorDisplay',
  path: 'src/content/opinie/*',
  format: { data: 'json' },
  columns: ['authorDisplay', 'rating', 'date'],
  schema: {
    authorDisplay: slugTitle(
      'Autor (imię + inicjał nazwiska)',
      'Np. „anna-k”. Autorzy dokładają jedną literę nazwiska – pełnego nazwiska nie publikujemy.'
    ),
    rating: fields.integer({
      label: 'Ocena (1–5)',
      validation: { isRequired: true, min: 1, max: 5 },
      defaultValue: 5,
    }),
    body: fields.text({
      label: 'Treść opinii',
      validation: { isRequired: true, length: { min: 1, max: 1000 } },
      multiline: true,
    }),
    date: fields.text({
      label: 'Data opinii (RRRR-MM-DD)',
      description: 'Np. 2026-12-26. Opinie układają się od najnowszej.',
      validation: {
        isRequired: true,
        pattern: {
          regex: /^\d{4}-\d{2}-\d{2}$/,
          message: 'Wpisz datę w formacie RRRR-MM-DD.',
        },
      },
    }),
  },
});
