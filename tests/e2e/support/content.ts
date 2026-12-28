import fs from 'node:fs';
import path from 'node:path';
import { load as loadYaml } from 'js-yaml';

const CONTENT_ROOT = path.resolve(process.cwd(), 'src/content');

export type ContentEntry = {
  file: string;
  slug: string;
  title: string;
  author?: string;
  order: number;
  coverImage?: string;
  coverAlt?: string;
  alt?: string;
  tag?: string;
  section: string;
  topic?: string;
  disclaimerNote?: string;
  status: 'published' | 'draft';
  hasContent: boolean;
  /** Raw body without frontmatter, used by content-driven search tests. */
  body?: string;
};

export type KnowledgeSection = {
  slug: string;
  title: string;
  order: number;
  kind: 'articles' | 'supplements' | 'kaciki';
  href?: string;
};

export type KnowledgeTopic = {
  slug: string;
  title: string;
  order: number;
  section: string;
};

export type KnowledgePage = {
  eyebrow: string;
  title: string;
  lead: string;
  allArticlesLabel: string;
  disclaimer: string;
};

export function readKnowledgePage(): KnowledgePage {
  const file = path.join(CONTENT_ROOT, 'baza-wiedzy-page', 'index.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;

  return {
    eyebrow: String(data.eyebrow ?? ''),
    title: String(data.title ?? ''),
    lead: String(data.lead ?? ''),
    allArticlesLabel: String(data.allArticlesLabel ?? ''),
    disclaimer: String(data.disclaimer ?? ''),
  };
}

export type CategoryEntry = {
  slug: string;
  title: string;
  order: number;
  recipes: string[];
};

type Frontmatter = Record<string, string | number | undefined>;

function bodyOf(source: string): string {
  const match = source.match(/^---\r?\n[\s\S]*?\r?\n---/);
  return (match ? source.slice(match[0].length) : source).trim();
}

function hasBody(source: string): boolean {
  return bodyOf(source).length > 0;
}

function parseFrontmatter(source: string): Frontmatter {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};

  return (loadYaml(match[1]) ?? {}) as Frontmatter;
}

type ArticleCollection = 'edukacja' | 'kacik-czytelniczy' | 'przepisy';

function readEntries(collection: ArticleCollection): ContentEntry[] {
  const directory = path.join(CONTENT_ROOT, collection);
  return fs
    .readdirSync(directory)
    .filter((file) => file.endsWith('.md') || file.endsWith('.mdx'))
    .map((file) => {
      const source = fs.readFileSync(path.join(directory, file), 'utf8');
      const data = parseFrontmatter(source);
      return {
        file,
        slug: file.replace(/\.(md|mdx)$/, ''),
        title: String(data.title ?? ''),
        author: data.author
          ? String(data.author)
          : collection === 'przepisy'
            ? 'Natalia Cupiał'
            : 'Donat Cupiał',
        order: Number(data.order ?? 0),
        coverImage: data.coverImage ? String(data.coverImage) : undefined,
        coverAlt: data.coverAlt ? String(data.coverAlt) : undefined,
        alt: data.alt ? String(data.alt) : undefined,
        tag: data.tag ? String(data.tag) : undefined,
        section: String(data.section ?? ''),
        topic: data.topic ? String(data.topic) : undefined,
        disclaimerNote: data.disclaimerNote ? String(data.disclaimerNote) : undefined,
        status: data.status === 'draft' ? ('draft' as const) : ('published' as const),
        hasContent: hasBody(source),
        body: bodyOf(source),
      };
    });
}

export function listEntries(collection: 'edukacja' | 'przepisy'): ContentEntry[] {
  const entries =
    collection === 'edukacja'
      ? [...readEntries('edukacja'), ...readEntries('kacik-czytelniczy')]
      : readEntries(collection);

  return entries.sort((a, b) => a.order - b.order);
}

export function listPublishedArticles(): ContentEntry[] {
  return listEntries('edukacja').filter((entry) => entry.status === 'published');
}

export type ArticleHeading = {
  level: 2 | 3;
  text: string;
};

const stripInlineMarkdown = (value: string): string =>
  value
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .trim();

/**
 * Extracts the H2/H3 headings from an article body without parsing MDX. Fenced
 * code blocks are skipped so shell examples are not mistaken for headings.
 * Inline markdown is stripped to match the text Astro renders.
 */
export function extractArticleHeadings(body: string): ArticleHeading[] {
  const headings: ArticleHeading[] = [];
  let inFence = false;

  for (const line of body.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = line.match(/^(#{2,3})\s+(.+?)\s*#*\s*$/);
    if (!match) continue;

    const text = stripInlineMarkdown(match[2]);
    if (!text) continue;

    headings.push({ level: match[1].length as 2 | 3, text });
  }

  return headings;
}

export function listKnowledgeSections(): KnowledgeSection[] {
  const directory = path.join(CONTENT_ROOT, 'sekcje-bazy-wiedzy');
  return fs
    .readdirSync(directory)
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const data = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8')) as {
        title?: unknown;
        order?: unknown;
        kind?: unknown;
        href?: unknown;
      };

      return {
        slug: file.slice(0, -'.json'.length),
        title: String(data.title ?? ''),
        order: Number(data.order ?? 0),
        kind:
          data.kind === 'supplements'
            ? ('supplements' as const)
            : data.kind === 'kaciki'
              ? ('kaciki' as const)
              : ('articles' as const),
        href: data.href ? String(data.href) : undefined,
      };
    })
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'pl'));
}

export function listKnowledgeTopics(): KnowledgeTopic[] {
  const directory = path.join(CONTENT_ROOT, 'tematy-bazy-wiedzy');
  return fs
    .readdirSync(directory)
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const data = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8')) as {
        title?: unknown;
        order?: unknown;
        section?: unknown;
      };

      return {
        slug: file.slice(0, -'.json'.length),
        title: String(data.title ?? ''),
        order: Number(data.order ?? 0),
        section: String(data.section ?? ''),
      };
    })
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'pl'));
}

export type FilmCategoryEntry = {
  slug: string;
  title: string;
  order: number;
  summary?: string;
  tileNote?: string;
  coverImage?: string;
  coverAlt?: string;
  hasContent: boolean;
  /** Raw body without frontmatter, used by content-driven embed tests. */
  body?: string;
};

export function listFilmCategories(): FilmCategoryEntry[] {
  const directory = path.join(CONTENT_ROOT, 'kacik-filmowy');
  return fs
    .readdirSync(directory)
    .filter((file) => file.endsWith('.md') || file.endsWith('.mdx'))
    .map((file) => {
      const source = fs.readFileSync(path.join(directory, file), 'utf8');
      const data = parseFrontmatter(source);
      return {
        slug: file.replace(/\.(md|mdx)$/, ''),
        title: String(data.title ?? ''),
        order: Number(data.order ?? 0),
        summary: data.summary ? String(data.summary) : undefined,
        tileNote: data.tileNote ? String(data.tileNote) : undefined,
        coverImage: data.coverImage ? String(data.coverImage) : undefined,
        coverAlt: data.coverAlt ? String(data.coverAlt) : undefined,
        hasContent: hasBody(source),
        body: bodyOf(source),
      };
    })
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'pl'));
}

export function listCategories(): CategoryEntry[] {
  const directory = path.join(CONTENT_ROOT, 'kategorie-przepisow');
  return fs
    .readdirSync(directory)
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const data = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8')) as {
        title?: string;
        order?: number;
        recipes?: unknown;
      };
      const recipes = Array.isArray(data.recipes)
        ? data.recipes.filter((slug): slug is string => typeof slug === 'string')
        : [];
      return {
        slug: file.slice(0, -'.json'.length),
        title: String(data.title ?? ''),
        order: Number(data.order ?? 0),
        recipes,
      };
    })
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'pl'));
}

export type ProductEntry = {
  file: string;
  slug: string;
  title: string;
  author?: string;
  examples?: string;
  summary?: string;
  image?: string;
  imageAlt?: string;
  hasContent: boolean;
  /** Raw body without frontmatter, used by content-driven search tests. */
  body?: string;
};

export function listProducts(): ProductEntry[] {
  const directory = path.join(CONTENT_ROOT, 'produkty');
  return fs
    .readdirSync(directory)
    .filter((file) => file.endsWith('.md') || file.endsWith('.mdx'))
    .map((file) => {
      const source = fs.readFileSync(path.join(directory, file), 'utf8');
      const data = parseFrontmatter(source);
      return {
        file,
        slug: file.replace(/\.(md|mdx)$/, ''),
        title: String(data.title ?? ''),
        author: data.author ? String(data.author) : 'Donat Cupiał',
        examples: data.examples ? String(data.examples) : undefined,
        summary: data.summary ? String(data.summary) : undefined,
        image: data.image ? String(data.image) : undefined,
        imageAlt: data.imageAlt ? String(data.imageAlt) : undefined,
        hasContent: hasBody(source),
        body: bodyOf(source),
      };
    });
}

export type ProductsPage = {
  lead: string;
  intro: string;
};

export function readProductsPage(): ProductsPage {
  const file = path.join(CONTENT_ROOT, 'produkty-page', 'index.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;

  return {
    lead: String(data.lead ?? ''),
    intro: String(data.intro ?? ''),
  };
}

export type ProductSection = {
  slug: string;
  title: string;
  description?: string;
  order: number;
  display: 'cards' | 'table';
  items: string[];
  columns: string[];
  rows: string[][];
};

export function listProductSections(): ProductSection[] {
  const directory = path.join(CONTENT_ROOT, 'sekcje-produktow');
  return fs
    .readdirSync(directory)
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const data = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8')) as {
        title?: string;
        description?: string;
        order?: number;
        display?: string;
        items?: unknown;
        columns?: unknown;
        rows?: unknown;
      };
      const items = Array.isArray(data.items)
        ? data.items.filter((slug): slug is string => typeof slug === 'string')
        : [];
      const columns = Array.isArray(data.columns)
        ? data.columns.filter((column): column is string => typeof column === 'string')
        : [];
      const rows = Array.isArray(data.rows)
        ? data.rows.map((row) => {
            const cells =
              row && typeof row === 'object' && 'cells' in row
                ? (row as { cells?: unknown }).cells
                : undefined;
            return Array.isArray(cells) ? cells.map((cell) => String(cell)) : [];
          })
        : [];

      return {
        slug: file.slice(0, -'.json'.length),
        title: String(data.title ?? ''),
        description: data.description ? String(data.description) : undefined,
        order: Number(data.order ?? 0),
        display: data.display === 'table' ? ('table' as const) : ('cards' as const),
        items,
        columns,
        rows,
      };
    })
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'pl'));
}

export type CollaborationArea = {
  title: string;
  summary: string;
  body: string;
};

export type CollaborationPage = {
  eyebrow: string;
  heading: string;
  lead: string;
  areasHeading: string;
  areas: CollaborationArea[];
  principlesHeading: string;
  principles: { title: string; body: string }[];
  stepsHeading: string;
  steps: { title: string; body: string }[];
  contactHeading: string;
  contactLead: string;
  contactDetails: { label: string; value: string }[];
  contactCtaLabel: string;
  contactCtaHref: string;
  partnersCtaLabel: string;
  partnersEyebrow: string;
  partnersHeading: string;
  partnersLead: string;
};

function readCardList(value: unknown): { title: string; body: string }[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    const record = (item ?? {}) as { title?: unknown; body?: unknown };
    return {
      title: String(record.title ?? ''),
      body: String(record.body ?? ''),
    };
  });
}

function readAreaList(value: unknown): CollaborationArea[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    const record = (item ?? {}) as { title?: unknown; summary?: unknown; body?: unknown };
    return {
      title: String(record.title ?? ''),
      summary: String(record.summary ?? ''),
      body: String(record.body ?? ''),
    };
  });
}

function readDetailList(value: unknown): { label: string; value: string }[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    const record = (item ?? {}) as { label?: unknown; value?: unknown };
    return {
      label: String(record.label ?? ''),
      value: String(record.value ?? ''),
    };
  });
}

export function readCollaborationPage(): CollaborationPage {
  const file = path.join(CONTENT_ROOT, 'wspolpraca', 'index.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;

  return {
    eyebrow: String(data.eyebrow ?? ''),
    heading: String(data.heading ?? ''),
    lead: String(data.lead ?? ''),
    areasHeading: String(data.areasHeading ?? ''),
    areas: readAreaList(data.areas),
    principlesHeading: String(data.principlesHeading ?? ''),
    principles: readCardList(data.principles),
    stepsHeading: String(data.stepsHeading ?? ''),
    steps: readCardList(data.steps),
    contactHeading: String(data.contactHeading ?? ''),
    contactLead: String(data.contactLead ?? ''),
    contactDetails: readDetailList(data.contactDetails),
    contactCtaLabel: String(data.contactCtaLabel ?? ''),
    contactCtaHref: String(data.contactCtaHref ?? ''),
    partnersCtaLabel: String(data.partnersCtaLabel ?? ''),
    partnersEyebrow: String(data.partnersEyebrow ?? ''),
    partnersHeading: String(data.partnersHeading ?? ''),
    partnersLead: String(data.partnersLead ?? ''),
  };
}

export type OpiniaEntry = {
  authorDisplay: string;
  rating: number;
  body: string;
  date: string;
};

export type OpiniePage = {
  eyebrow: string;
  heading: string;
  lead: string;
  ownHeading: string;
  externalHeading: string;
  externalLabel: string;
  externalUrl: string;
  emptyText: string;
  addReviewLabel: string;
  formHeading: string;
};

export function readOpiniePage(): OpiniePage {
  const file = path.join(CONTENT_ROOT, 'opinie-page', 'index.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;

  return {
    eyebrow: String(data.eyebrow ?? ''),
    heading: String(data.heading ?? ''),
    lead: String(data.lead ?? ''),
    ownHeading: String(data.ownHeading ?? ''),
    externalHeading: String(data.externalHeading ?? ''),
    externalLabel: String(data.externalLabel ?? ''),
    externalUrl: String(data.externalUrl ?? ''),
    emptyText: String(data.emptyText ?? ''),
    addReviewLabel: String(data.addReviewLabel ?? ''),
    formHeading: String(data.formHeading ?? ''),
  };
}

export function listOpinie(): OpiniaEntry[] {
  const directory = path.join(CONTENT_ROOT, 'opinie');
  if (!fs.existsSync(directory)) return [];

  return fs
    .readdirSync(directory)
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const data = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8')) as {
        authorDisplay?: unknown;
        rating?: unknown;
        body?: unknown;
        date?: unknown;
      };
      return {
        authorDisplay: String(data.authorDisplay ?? ''),
        rating: Number(data.rating ?? 0),
        body: String(data.body ?? ''),
        date: String(data.date ?? ''),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.authorDisplay.localeCompare(b.authorDisplay, 'pl'));
}

export type PricingItem = {
  name: string;
  price: string;
};

export type ContactPage = {
  heading: string;
  lead: string;
  visitQuestion: string;
  visitAnswer: string;
  pricingHeading: string;
  pricingItems: PricingItem[];
  scheduleEnabled: boolean;
  scheduleHeading: string;
  scheduleEmbedUrl: string;
  companyName: string;
  nip: string;
  regon: string;
  phone: string;
  email: string;
};

export function readContactPage(): ContactPage {
  const file = path.join(CONTENT_ROOT, 'contact', 'index.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;

  const pricingItems = Array.isArray(data.pricingItems)
    ? data.pricingItems.map((item) => {
        const record = (item ?? {}) as { name?: unknown; price?: unknown };
        return {
          name: String(record.name ?? ''),
          price: String(record.price ?? ''),
        };
      })
    : [];

  return {
    heading: String(data.heading ?? ''),
    lead: String(data.lead ?? ''),
    visitQuestion: String(data.visitQuestion ?? ''),
    visitAnswer: String(data.visitAnswer ?? ''),
    pricingHeading: String(data.pricingHeading ?? ''),
    pricingItems,
    scheduleEnabled: data.scheduleEnabled === true,
    scheduleHeading: String(data.scheduleHeading ?? ''),
    scheduleEmbedUrl: String(data.scheduleEmbedUrl ?? ''),
    companyName: String(data.companyName ?? ''),
    nip: String(data.nip ?? ''),
    regon: String(data.regon ?? ''),
    phone: String(data.phone ?? ''),
    email: String(data.email ?? ''),
  };
}

export type ScopeOfCareItem = {
  title: string;
  body: string;
  href?: string;
  linkLabel?: string;
};

export type ScopeOfCarePage = {
  eyebrow: string;
  heading: string;
  lead: string;
  items: ScopeOfCareItem[];
};

export function readScopeOfCarePage(): ScopeOfCarePage {
  const file = path.join(CONTENT_ROOT, 'zakres', 'index.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;

  const items = Array.isArray(data.items)
    ? data.items.map((item) => {
        const record = (item ?? {}) as Record<string, unknown>;
        return {
          title: String(record.title ?? ''),
          body: String(record.body ?? ''),
          href: record.href ? String(record.href) : undefined,
          linkLabel: record.linkLabel ? String(record.linkLabel) : undefined,
        };
      })
    : [];

  return {
    eyebrow: String(data.eyebrow ?? ''),
    heading: String(data.heading ?? ''),
    lead: String(data.lead ?? ''),
    items,
  };
}

export type ApproachPage = {
  eyebrow: string;
  heading: string;
  pillars: { title: string; body: string }[];
};

export function readApproachPage(): ApproachPage {
  const file = path.join(CONTENT_ROOT, 'podejscie', 'index.mdx');
  const source = fs.readFileSync(file, 'utf8');
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const data = (match ? loadYaml(match[1]) : {}) as Record<string, unknown>;

  return {
    eyebrow: String(data.eyebrow ?? ''),
    heading: String(data.heading ?? ''),
    pillars: readCardList(data.pillars),
  };
}

export type ProfileGalleryItem = {
  image: string;
  alt?: string;
  caption?: string;
  document?: string;
};

export type AboutProfile = {
  name: string;
  role: string;
  photo?: string;
  photoAlt?: string;
  bio: string;
  gallery: ProfileGalleryItem[];
};

export type AboutPage = {
  eyebrow: string;
  heading: string;
  profiles: AboutProfile[];
};

export function readAboutPage(): AboutPage {
  const file = path.join(CONTENT_ROOT, 'about', 'index.mdx');
  const source = fs.readFileSync(file, 'utf8');
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const data = (match ? loadYaml(match[1]) : {}) as Record<string, unknown>;

  const profiles = Array.isArray(data.profiles)
    ? data.profiles.map((item) => {
        const record = (item ?? {}) as Record<string, unknown>;
        const gallery = Array.isArray(record.gallery)
          ? record.gallery.map((entry) => {
              const galleryItem = (entry ?? {}) as Record<string, unknown>;
              return {
                image: String(galleryItem.image ?? ''),
                alt: galleryItem.alt ? String(galleryItem.alt) : undefined,
                caption: galleryItem.caption ? String(galleryItem.caption) : undefined,
                document: galleryItem.document ? String(galleryItem.document) : undefined,
              };
            })
          : [];

        return {
          name: String(record.name ?? ''),
          role: String(record.role ?? ''),
          photo: record.photo ? String(record.photo) : undefined,
          photoAlt: record.photoAlt ? String(record.photoAlt) : undefined,
          bio: String(record.bio ?? ''),
          gallery,
        };
      })
    : [];

  return {
    eyebrow: String(data.eyebrow ?? ''),
    heading: String(data.heading ?? ''),
    profiles,
  };
}

export type Collaborator = {
  name: string;
  role?: string;
  workplace?: string;
  photo?: string;
  photoAlt?: string;
  bio?: string;
  link?: string;
  linkLabel?: string;
};

export type Profession = {
  slug: string;
  title: string;
  order: number;
  summary?: string;
  members: Collaborator[];
};

export function listProfessions(): Profession[] {
  const directory = path.join(CONTENT_ROOT, 'professions');
  return fs
    .readdirSync(directory)
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const data = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8')) as {
        title?: unknown;
        order?: unknown;
        summary?: unknown;
        members?: unknown;
      };

      const members = Array.isArray(data.members)
        ? data.members.map((item) => {
            const record = (item ?? {}) as Record<string, unknown>;
            return {
              name: String(record.name ?? ''),
              role: record.role ? String(record.role) : undefined,
              workplace: record.workplace ? String(record.workplace) : undefined,
              photo: record.photo ? String(record.photo) : undefined,
              photoAlt: record.photoAlt ? String(record.photoAlt) : undefined,
              bio: record.bio ? String(record.bio) : undefined,
              link: record.link ? String(record.link) : undefined,
              linkLabel: record.linkLabel ? String(record.linkLabel) : undefined,
            };
          })
        : [];

      return {
        slug: file.slice(0, -'.json'.length),
        title: String(data.title ?? ''),
        order: Number(data.order ?? 0),
        summary: data.summary ? String(data.summary) : undefined,
        members,
      };
    })
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'pl'));
}
