/** What the build writes for search engines and link previews (TICKET-046). Pure; runs in Node only. */
import { PAGES, SITE, aboutHtml, type Page } from '../src/lib/pages';

const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const url = (page: Page) => SITE + page.path;
const IMAGE = `${SITE}/og-image.png`;

/** The file that holds a page: `index.html`, `scale.html`, … */
export const fileOf = (page: Page) => `${page.path.slice(1) || 'index'}.html`;

function structuredData(page: Page) {
  const site = {
    '@type': 'WebSite',
    '@id': `${SITE}/#website`,
    name: 'Guitar Map',
    alternateName: ['GuitarMap', 'guitar-map.com'],
    url: `${SITE}/`,
  };
  const app = {
    '@type': 'WebApplication',
    '@id': `${url(page)}#app`,
    name: page.tab ? `Guitar Map ${page.name}` : 'Guitar Map',
    url: url(page),
    description: page.description,
    image: IMAGE,
    applicationCategory: 'MusicApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    inLanguage: 'en',
    isPartOf: { '@id': site['@id'] },
  };
  return { '@context': 'https://schema.org', '@graph': [site, app] };
}

function head(page: Page): string {
  const title = escape(page.title);
  const description = escape(page.description);
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${url(page)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Guitar Map" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url(page)}" />`,
    `<meta property="og:image" content="${IMAGE}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="A scale shown on the Guitar Map fretboard" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    // `<` could end the script element.
    `<script type="application/ld+json">${JSON.stringify(structuredData(page)).replaceAll('<', '\\u003c')}</script>`,
  ].join('\n    ');
}

/** The app's own markup for the heading and the text; `src/main.ts` replaces all of it. */
const body = (page: Page) => `<header>
  <h1>${escape(page.heading)}</h1>
  <p>${escape(page.tagline)}</p>
</header>
<div class="boot"><noscript>The fretboard needs JavaScript.</noscript></div>
<article class="about">
${aboutHtml(page)}
</article>`;

/** Fills the two marks in `index.html`. */
export function pageHtml(template: string, page: Page): string {
  for (const mark of ['<!--page-head-->', '<!--page-body-->']) {
    if (template.split(mark).length !== 2) throw new Error(`index.html must hold ${mark} once`);
  }
  // Functions, because `$` is special in a replacement string.
  return template.replace('<!--page-head-->', () => head(page)).replace('<!--page-body-->', () => body(page));
}

export const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map((page) => `  <url><loc>${url(page)}</loc></url>`).join('\n')}
</urlset>
`;
