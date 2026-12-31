---
id: TICKET-046
title: Pages for search engines — one address per tab
label: wayfinder:task
status: closed
assignee: Marcin
blocked_by: []
map: null
---

## Question

Google had one page of the site, titled "Guitar Map", whose HTML held no text. Competitors with the
same name describe what they do. How does the site tell search engines what it offers?

## Resolution

- Each tab has an address: `/scale`, `/chord`, `/arpeggio`, `/progression`, `/identify-chords`, `/practice`.
  `src/lib/pages.ts` holds the title, description and heading of each, and of the home page. The build
  writes one HTML file per page from `index.html` (`seo/html.ts`, called in `vite.config.ts`), with a canonical
  address, link-preview tags and structured data, and `sitemap.xml`. `public/robots.txt` names the sitemap.
- `vercel.json` rewrites each address to its file. Not `cleanUrls`: that redirects `/index.html`, and a
  browser refuses a stored redirect as the answer to a navigation, which would break the app offline.
- The app draws the same heading, so what a visitor and a crawler read is the same.
- The address follows the tab, by `replaceState`. An address that is not ours is left alone.
- An address opens its tab with the last view if that was on the same tab, and otherwise with the tab's default,
  in the tuning last used. A share link beats the address.
- Offline, the worker answers an address with its own stored file, or else with `index.html`.

`/privacy` is a plain file, `public/privacy.html`, without the app, linked from the footer. It says what the site
stores and what Vercel sees, so **change it with any new storage, analytics or outside service**.

## Changed after the first try

- The address now follows the tab **from the home page too**. Leaving `/` alone looked like a bug.
- Switching tabs or refreshing shows the title of the whole app in the browser tab. The titles per page stay in the
  served HTML, for search results, and show when such an address is opened directly.
- The text under the app moved to one guide, `public/how-to-use.html`, linked beside the tagline. On a desktop the
  page does not scroll; a panel of controls that does not fit scrolls by itself.

A page per tuning (`/tunings/dadgad`, …) was left for later.
