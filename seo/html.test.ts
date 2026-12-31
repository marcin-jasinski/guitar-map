import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { PAGES, SITE, pageAt, pageOf } from '../src/lib/pages';
import { SCALES } from '../src/lib/theory';
import { fileOf, pageHtml, sitemap } from './html';

// The pages for search engines (TICKET-046).

const root = join(import.meta.dirname, '..');
const template = readFileSync(join(root, 'index.html'), 'utf8');
const TABS = ['scale', 'chord', 'arpeggio', 'progression', 'identify', 'practice'] as const;

test('every tab has one page, and the home page has none', () => {
  expect(PAGES.map((page) => page.tab)).toEqual([undefined, ...TABS]);
  for (const tab of TABS) expect(pageOf(tab).tab).toBe(tab);
});

test('an address is found with or without a slash at the end', () => {
  for (const page of PAGES) expect(pageAt(page.path)).toBe(page);
  expect(pageAt('/chord/')).toBe(pageOf('chord'));
  expect(pageAt('/some/path')).toBeUndefined();
});

test('titles and descriptions are unique and fit a search result', () => {
  for (const field of ['title', 'description', 'heading'] as const) {
    expect(new Set(PAGES.map((page) => page[field])).size, field).toBe(PAGES.length);
  }
  for (const { path, title, description } of PAGES) {
    expect(title.length, `${path} title`).toBeLessThanOrEqual(60);
    expect(description.length, `${path} description`).toBeLessThanOrEqual(155);
  }
});

const guide = readFileSync(join(root, 'public/how-to-use.html'), 'utf8');

test('the guide links every page, and no address or section that is not there', () => {
  const links = [...guide.matchAll(/<a href="([^"]*)"/g)].map((m) => m[1]);
  for (const { path } of PAGES) expect(links).toContain(path);
  for (const link of links) {
    if (link.startsWith('#')) expect(guide).toContain(`id="${link.slice(1)}"`);
    else expect([...PAGES.map(({ path }) => path), '/privacy']).toContain(link);
  }
});

test('the number of scales in the texts is the real one', () => {
  const scales = `${Object.keys(SCALES).length} `;
  expect(guide).toContain(`There are ${scales}scales`);
  expect(pageOf('scale').description).toContain(`${scales}guitar scales`);
});

test('a page holds its own title, address and heading, and valid structured data', () => {
  for (const page of PAGES) {
    const html = pageHtml(template, page);
    expect(html).not.toContain('<!--page');
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html.match(/<h1>/g)).toHaveLength(1);
    expect(html).toContain(`<title>${page.title.replaceAll('&', '&amp;')}</title>`);
    expect(html).toContain(`<link rel="canonical" href="${SITE}${page.path}" />`);
    expect(html).toContain('href="/how-to-use"');
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1]);
    expect(data['@graph'].map((item: { '@type': string }) => item['@type'])).toEqual(['WebSite', 'WebApplication']);
  }
});

test('a template without its marks is an error, not an empty page', () => {
  expect(() => pageHtml('<html></html>', PAGES[0])).toThrow('page-head');
});

test('the sitemap lists every page, and robots.txt names the sitemap', () => {
  expect([...sitemap().matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])).toEqual([
    ...PAGES.map((p) => SITE + p.path),
    `${SITE}/how-to-use`,
  ]);
  expect(readFileSync(join(root, 'public/robots.txt'), 'utf8')).toContain(`Sitemap: ${SITE}/sitemap.xml`);
});

test('the host maps every address to its file', () => {
  const { rewrites } = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
  expect(rewrites).toEqual([
    ...PAGES.slice(1).map((page) => ({ source: page.path, destination: `/${fileOf(page)}` })),
    // Plain files in public/, without the app.
    { source: '/how-to-use', destination: '/how-to-use.html' },
    { source: '/privacy', destination: '/privacy.html' },
  ]);
});
