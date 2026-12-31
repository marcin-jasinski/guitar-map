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
  `src/lib/pages.ts` holds the title, description, heading and text of each, and of the home page. The build
  writes one HTML file per page from `index.html` (`seo/html.ts`, called in `vite.config.ts`), with a canonical
  address, link-preview tags and structured data, and `sitemap.xml`. `public/robots.txt` names the sitemap.
- `vercel.json` rewrites each address to its file. Not `cleanUrls`: that redirects `/index.html`, and a
  browser refuses a stored redirect as the answer to a navigation, which would break the app offline.
- The app draws the same heading and text, so what a visitor and a crawler read is the same.
- On the address of a tab, the address, title and text follow the tab, by `replaceState`. **The home page keeps
  its address** and brings back the last view, as before. Any other address is left alone too.
- An address opens its tab with the last view if that was on the same tab, and otherwise with the tab's default,
  in the tuning last used. A share link beats the address.
- Offline, the worker answers an address with its own stored file, or else with `index.html`.

`/privacy` is a plain file, `public/privacy.html`, without the app, linked from the footer. It says what the site
stores and what Vercel sees, so **change it with any new storage, analytics or outside service**.

A page per tuning (`/tunings/dadgad`, …) was left for later.
