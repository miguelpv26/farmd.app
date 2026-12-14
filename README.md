# FarmD

**A vitamin D calculator: how much vitamin D3 your skin makes in the Sun, and how long until you burn.**
It works from your skin type, place, date, time and the skin you expose. Everything is calculated in your browser: no backend, no accounts, no cookies, no analytics. Educational estimate, not medical advice.

`SvelteKit · Svelte 5` · `TypeScript strict` · `No backend` · `No cookies · no analytics` · `EN · ES` · `Cloudflare` · `MIT licensed`

> Live at **[farmd.app](https://farmd.app)** · **[/en/](https://farmd.app/en/)** · **[/es/](https://farmd.app/es/)**

---

## Why this repo is interesting

Most "how much sun do I need" tools give one number for one UV index. FarmD models what actually changes the answer: where the Sun is minute by minute, the forecast clouds, the ground you stand on, your posture, which way you face, and which parts of your body are uncovered. It does all of that in the browser, with a model that is plain, unit-tested TypeScript.

The interesting parts, at a glance:

- ☀️ **A real model, not a lookup table**: sun position, clear-sky UV, clouds, altitude, ground reflection and body geometry, integrated minute by minute. _(deep dive below)_
- 🧍 **An interactive body figure**: tap a body part to cycle it through uncovered, half covered and covered, or dress the figure from an outfit list. It is fully keyboard- and screen-reader-operable.
- 🛡️ **Security**: a strict hash-based Content-Security-Policy with no `unsafe-inline`, outside data checked before use, HSTS preload, and a Worker that repeats the headers on the root redirect.
- 🔒 **Privacy**: two outside services, and neither gets your exact position: Open-Meteo gets your coordinates rounded to about 5 km, and OpenStreetMap's Nominatim, which names your own location, rounded to about 1 km. Settings never leave your browser.
- 🔍 **SEO**: per-locale `canonical`/`hreflang`/`x-default`, Open Graph and Twitter cards, a JSON-LD `@graph`, and a sitemap generated at deploy time.
- 🌍 **Bilingual**: English and Spanish, with the root `/` sending each visitor to their language.

---

## Tech & tooling

| Concern         | Choice                                                                                 |
| --------------- | -------------------------------------------------------------------------------------- |
| Framework       | SvelteKit with Svelte 5 runes, prerendered to static HTML (`adapter-static`)           |
| Language        | TypeScript, strict                                                                     |
| i18n            | Paraglide JS: `messages/en.json`, `messages/es.json`, locale always in the URL         |
| Tests           | Vitest: the model, the Open-Meteo adapters, settings, time zones and the root redirect |
| Quality         | `svelte-check`, ESLint, Prettier                                                       |
| Package manager | pnpm (Node ≥ 24)                                                                       |
| Data            | Open-Meteo forecast and geocoding APIs, Nominatim for your location's name; no keys    |
| Hosting         | Cloudflare: the static site plus one Worker for language routing                       |

---

## Architecture

### Language routing

The site has no real root page. `cloudflare/worker.js` is the only thing that lives at `/`. It reads `Accept-Language`, looks **only at the highest-priority entry**, and sends a `302` to `/es/` for Spanish and the regional languages of Spain (`es`, `ca`, `eu`, `gl`), or to `/en/` otherwise. Bots and humans are redirected identically, with no User-Agent cloaking. The endpoint is marked `X-Robots-Tag: noindex, nofollow` and sends `Vary: Accept-Language`. It also repeats the core security headers, because this is often the first response at the origin. Everything except `/` falls through to the static site.

`static/index.html` is the fallback for `/` wherever the Worker doesn't run, such as a local preview or Cloudflare's `*.workers.dev` or `*.pages.dev` preview addresses. It can't read `Accept-Language`, so it goes to English and links to Spanish.

### Pages

Each page is prerendered once per locale:

- the calculator (`/en/`, `/es/`)
- the methodology (`/en/methodology/`, `/es/methodology/`)
- about (`/en/about/`, `/es/about/`)

All copy lives in `messages/{en,es}.json`. Any text, metadata or structured-data change is made in **both** files.

### The calculator

`Calculator.svelte` holds the form and the result. You choose:

- a place, by searching for it, using your device's location, or typing coordinates;
- your skin type, age and sunscreen;
- the date, time and length of the session;
- what you're wearing and how you're placed, on the body figure;
- the ground and the sky: the live forecast, or a sky you pick.

The result updates as you change anything. It shows vitamin D3 in IU and µg compared with daily intake references, the time until the first sunburn and which body part burns first, and the UV and sun height behind the numbers.

Settings are kept in `localStorage`, on that device only, and are checked field by field when loaded: anything missing or invalid falls back to its default.

---

## ☀️ The model (deep dive)

`src/lib/vitd-core/` is pure TypeScript, with no DOM, network or Svelte, and every part is unit-tested. The methodology page explains it for non-specialists. In short:

1. **Where the Sun is.** NOAA's solar calculator equations (Meeus) give the Sun's height for any place and minute.
2. **How much UV reaches the ground.** A clear-sky UV index from the Sun's height and ozone (Madronich's approximation) is adjusted:
   - **Altitude:** about +8% per 1,000 m.
   - **Clouds:** the forecast's all-sky to clear-sky UV ratio, hour by hour through the session (and after it, for the time to burn), or the sky you choose, for the whole day.
3. **How much UV reaches each part of your body.** The body is split into patches, most with a front and a back, each weighted by its share of the skin: the adult rule of nines (Wallace), with the buttocks as their own 5% patch from Lund and Browder's chart. For your posture and the way you face, each patch gets three kinds of UV:
   - **direct** sunlight;
   - **diffuse** UV from the open sky, which is about half of all UV even at midday;
   - UV **reflected** off the ground, which depends on the surface (grass, sand, snow, water…).
4. **The dose.** UV is integrated over the session, minute by minute.
5. **Sunburn.** The first patch to reach your skin type's minimal erythema dose (MED) burns first. The check uses each patch's most exposed point and ignores slivers of skin, counting only patches at least 10% bare.
6. **Vitamin D3.** The vitamin D-effective dose is converted with Holick's rule of thumb: a quarter of your sunburn dose on a quarter of your body makes about 1,000 IU. On top of that:
   - Low sun counts for less.
   - Longer sessions level off, because previtamin D3 saturates.
   - Older skin makes less.
   - Sunscreen is modelled **as people really apply it** (about 0.75 mg/cm², not the 2 mg/cm² on the label), so SPF 50 protects far less than the label suggests.

Real skin varies a lot between people, so the results are estimates, not predictions of blood levels.

---

## 🛡️ Security

The site is static, so there is no server code, database or session to attack. What runs in the browser is still locked down.

**Content-Security-Policy.** SvelteKit generates it with hashes of its own inline scripts (`csp` in `vite.config.ts`) and writes it into every page:

```
default-src 'self'; script-src 'self' 'sha256-…'; style-src 'self';
style-src-attr 'unsafe-hashes' 'sha256-…'; img-src 'self'; font-src 'self';
connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com
            https://nominatim.openstreetmap.org;
manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'
```

`static/_headers` adds what a `<meta>` CSP can't express: `frame-ancestors 'none'`.

- **No `unsafe-inline`.** The only inline style allowed is SvelteKit's visually hidden route announcer, by its exact hash. If a SvelteKit update changes that style, the console reports the new hash: replace the one in `vite.config.ts`.
- **The page can only talk to farmd.app, Open-Meteo and Nominatim**, so even injected code would have nowhere to send data.
- **Outside data is checked, not trusted.** Open-Meteo's and Nominatim's answers are validated before use: time zones, value ranges, and series lengths that must match the hours. A bad answer shows as "unavailable" rather than wrong numbers. Svelte escapes everything it displays.

**And the rest of the profile:**

- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Cross-Origin-Opener-Policy: same-origin`
- `Permissions-Policy`: location for FarmD only; camera, microphone, payment and USB denied
- Hashed build files (`/_app/immutable/*`) cached for a year, `immutable`

The Worker repeats these headers on the root redirect. `pnpm audit` is kept clean. One override in `pnpm-workspace.yaml` moves the deploy zip tool onto a patched `minimatch`; it can go once `archiver` updates.

---

## 🔍 SEO

`src/lib/components/Seo.svelte` writes every page's `<head>`:

- per-locale `<title>`, description, and keywords on the home page;
- `canonical` plus `hreflang` alternates for `en`, `es` and `x-default`, matching the sitemap;
- **Open Graph** and **Twitter Card** tags, with a **1200×630 card per locale** (`static/og-image.png`, `static/og-image.es.png`);
- a **JSON-LD `@graph`**: `WebSite`, `WebPage`, `BreadcrumbList`, `WebApplication` (`HealthApplication`), `ImageObject` and `Person`.

`sitemap.xml` is **generated at deploy time** by `scripts/deploy.js`, with one `<url>` per page per locale and reciprocal `hreflang` alternates. `robots.txt` allows crawling and points to it. The language-negotiation root is `noindex` and never a canonical target.

---

## ♿ Accessibility

- Every page has `lang` and `dir` for its locale, semantic landmarks and one `<h1>`.
- **The body figure works without sight or a mouse.** Each body part is a focusable control (Enter or Space cycles it) whose name says its state, for example "Face: uncovered". A text list of UV by body part repeats what the colours show.
- The outfit list is a disclosure button with `aria-expanded` and `aria-controls`.
- Tooltips are native popovers: they open in the browser's top layer, never clipped, and close with Esc.
- `:focus-visible` outlines on every control.
- Text contrast meets WCAG AA (at least 4.5:1) in both themes, the orange accent included.
- Headings run in order: the page `<h1>`, an `<h2>` per calculator section (inside each `<legend>`), `<h3>` for the steps within.
- `prefers-reduced-motion` turns off transitions. The theme follows `prefers-color-scheme` until the header's theme button picks one (see Design).

---

## ⚡ Performance

- **Prerendered HTML** for every page and locale, so there's nothing to render on a server.
- **The model runs in the browser.** Changing any input recalculates instantly, with no network round trip.
- **System fonts**, so there are no font downloads.
- **Hashed build files cached for a year.** A new deploy changes their names, so nothing goes stale.
- The forecast is fetched once per place and kept in memory while you change the other inputs.

---

## 🔒 Privacy

FarmD doesn't watch you.

- **No analytics, no cookies, no trackers, no consent banner**, because there is nothing to consent to.
- **Two outside services, Open-Meteo and OpenStreetMap's Nominatim.**
  - The forecast request carries your coordinates **rounded to 0.05° (about 5 km)**: enough for UV, too coarse to find a home. So does the request for your own location's ground height, made only when the device gives no altitude (most computers, and phones placed by Wi-Fi).
  - The place search sends only the text you type.
  - To name your own location, Nominatim gets it **rounded to 0.01° (about 1 km)**: enough for the village, not the street. Once when you first use your location and once each time it changes; the name is saved with the place.
- **Your device's location** is used only once you've asked for it, and is never sent unrounded. After that, FarmD checks it again each time you open the page, so the place follows you, but only if the browser already allows it: it never asks on its own.
- **Settings stay in your browser** (`localStorage`), and so does a theme picked with the theme button. Nothing is stored anywhere else.
- **Sharing happens on your device.** The share card is drawn in the browser and goes only where you send it (the share sheet, a saved file or the clipboard). It shows the place's name only if you tick the box, and never coordinates.

---

## 🎨 Design

A warm, sunny palette: a cream page in light mode, a deep brown one in dark mode, and an orange accent taken from the pixel-art sun logo. In dark mode it's `#ffa64d` throughout. In light mode the accent is `#c25e00` for fills, borders, rings and large text, while normal-size orange text uses a deeper ink, `#a85200`, and text on orange fills is near-black, so everything keeps WCAG AA contrast. Every graphic is pixel art, to match the logo:

- The weather icons are text sprites on a 16-pixel grid (`src/lib/pixel.ts`): sun (in the logo's orange), clouds, moon, rain, snow and fog, plus the map pin. They're drawn as merged `<rect>` runs with crisp edges at whole-number sizes (32 and 48 px). The theme button reuses the same sun and moon at 2×.
- The body figure snaps to a 3-unit grid, with stepped corners, a stepped round head and a checkerboard dither for clothes. A few pixel marks tell front from back: eyes and a mouth, nipples (with a shade under each breast on the female figure), a belly button, genitals (a short cleft for her, a bulge for him) and kneecaps in front, the bum's cleft behind. Clothing hides them like it hides skin, filling each part from the top down.

**Share card.** The result's Share button opens a 1080×1350 image (`src/lib/share.ts`) in the logo's dark palette, whatever the theme: the weather icon of the sky the result used above (drawn from the same layers as the page's icons, `src/lib/weather-icon.ts`), "I farmed 460–1,070 IU of vitamin D" in the middle with its share of the daily minimum, and the picked surface below with farmd.app on it: grass or soil with a row of pixel seedlings, paving, sand, waves or snow. The shared text ends with a matching weather emoji. It's drawn on a canvas with plain rectangles and text, since the CSP's `img-src 'self'` rules out blob: and data: images; the canvas doubles as the preview. Phones get the system share sheet with the image and a line of text; everywhere there's also Save image and Copy text.

**Header.** Its bottom border is a horizon: the page tabs stand on it, and the current page's tab has a stepped pixel sun rising from it. Languages are an EN/ES switch, and the theme button shows the forecast icons' pixel moon or sun for the theme it switches to.

**Light and dark.** Every colour token is a `light-dark()` pair in `tokens.css`, so the system's colour scheme picks the theme. The theme button overrides it with `data-theme` on `<html>` (`src/lib/theme.ts`), stored in `localStorage`; choosing the system's own theme clears the choice, so the page follows the system again. `static/theme.js` applies a stored choice from `<head>` before the first paint; it's a file rather than an inline script because the CSP only allows hashed inline scripts. The static 404 pages always follow the system.

Skin-type choices are shown as colour swatches. Type is the system font stack. The social cards reuse the logo on its own dark background, with the wordmark "Farm" in cream and "D" in orange.

---

## 📱 PWA

Each locale links its own manifest: `site.webmanifest` (English, `start_url: /en/`) and `site.es.webmanifest` (Spanish, `start_url: /es/`). Both have `scope: /`, distinct `id`s, a localised description and maskable 192 and 512 px icons. There is no service worker, so the app needs a connection.

---

## Commands

```sh
pnpm install
pnpm dev        # development server
pnpm test       # unit tests
pnpm check      # svelte-check + TypeScript
pnpm lint       # Prettier + ESLint
pnpm build      # static site in build/
pnpm preview    # serve the build locally
pnpm run deploy # build, then zip it with a fresh sitemap.xml → farmd_app.zip
```

`pnpm run deploy` needs the `run`: plain `pnpm deploy` is a different, built-in pnpm command.

`src/lib/paraglide/` is generated from `messages/` by `pnpm dev` and `pnpm build`, and is gitignored.

---

## Build & deploy

Everything is done in the Cloudflare dashboard, with no Wrangler.

### The site

1. `pnpm run deploy` writes `farmd_app.zip`: the whole `build/` plus a generated `sitemap.xml`.
2. In **Workers & Pages**, upload the zip to the `farmd` project.

The `farmd` project also owns the `farmd.app` custom domain, which serves every page.

### The root redirect

`cloudflare/worker.js` runs as a separate Worker, `farmd-redirect`, attached to a single route. It only needs redeploying when the redirect itself changes. To set it up from scratch:

1. **Workers & Pages → Create application → Start with Hello World**, name it `farmd-redirect`, deploy.
2. **Edit code**, replace everything with `cloudflare/worker.js`, **Deploy**.
3. In `farmd-redirect`: **Settings → Domains & Routes → Add → Route**.
   - Zone: `farmd.app`
   - Route: `farmd.app/` (exactly that: no `*`, so the Worker runs only for the root)
   - Failure mode: **Fail open**, so visitors fall through to the static fallback if the Worker ever fails

> ⚠️ The route goes on **`farmd-redirect`**, never on `farmd`. On `farmd` it would just serve the static fallback page.

`cloudflare/wrangler.toml` isn't used for deploying. It records the Worker's name and entry file, in case it's ever deployed with Wrangler.

### Icons and link-preview images

`favicon.ico`, `favicon-96x96.png` and `apple-touch-icon.png` in `static/` come from [realfavicongenerator.net](https://realfavicongenerator.net/). Its `site.webmanifest` isn't used: the two manifests in `static/` (one per language) already point to the same icon files. Nor is its `favicon.svg`: it is two PNGs wrapped in SVG, over 1 MB.

The other images are rendered from the two logos in `branding/` by `scripts/icons.sh` (ImageMagick 7):

- `branding/logo-mark.png`, the sun with the D:
  - `logo-mark.png`, the header and 404 logo, and `sun.png`, the sun with its D filled in, for the weather icons;
  - `favicon.svg`, the mark traced as vector rectangles (under 1 kB): on a dark disc in a light browser theme, on its own in a dark one;
  - `web-app-manifest-192x192.png` and `web-app-manifest-512x512.png`, the Android app icons: maskable, so the sun is small enough to survive any launcher's crop.
- `branding/logo-stacked.png`, the sun over the "FarmD" wordmark: the link previews `og-image.png` and `og-image.es.png`, whose texts are in the script.

Run it again after changing a logo or a preview text:

```sh
bash scripts/icons.sh
```

`branding/jersey-20-regular.ttf` is the site's font as TTF, only for the previews' text; the site itself serves the WOFF2 in `static/fonts/`.

### Font

The site's font is [Jersey 20](https://fonts.google.com/specimen/Jersey+20), self-hosted as `static/fonts/jersey-20-v4-latin-regular.woff2` under the SIL Open Font License (`static/fonts/OFL.txt`). Jersey 20 has only one weight, so bold text uses `static/fonts/jersey-20-v4-farmd-heavy-v1.woff2`, a heavier cut made from it by `scripts/heavy-font.py` (each letter one grid square wider, and one more of spacing); the license allows modified versions. Their `@font-face` rules are in `src/lib/styles/tokens.css`, the layout preloads both, and `static/_headers` caches them as immutable: a new version of either needs a new file name, changed there, in the preloads in `src/routes/+layout.svelte`, and in `static/404.css`.

---

## Project structure

```
farmd/
├── src/
│   ├── lib/
│   │   ├── vitd-core/          # the model: solar, uv, dose, body, skin, synthesis (+ tests)
│   │   ├── services/           # Open-Meteo forecast and geocoding adapters (+ tests)
│   │   ├── components/         # Calculator, BodyFigure, DummyEditor, PlaceSearch, Seo…
│   │   ├── styles/tokens.css   # design tokens, light and dark
│   │   ├── outfit.ts           # clothes and poses → uncovered skin
│   │   ├── pixel.ts            # text sprites → SVG rects, for the pixel-art icons
│   │   ├── settings.ts         # saved settings and their validation
│   │   ├── share.ts            # the share card, drawn on a canvas
│   │   ├── theme.ts            # light/dark choice: storage and <html data-theme>
│   │   ├── sky.ts  time.ts  intake.ts
│   │   └── paraglide/          # generated from messages/, gitignored
│   ├── routes/                 # +page (calculator), methodology/, about/, +layout
│   ├── app.html  hooks.ts  hooks.server.ts
├── messages/                   # en.json, es.json: all UI text
├── static/
│   ├── _headers                # security and cache headers
│   ├── theme.js                # applies a stored theme before the first paint
│   ├── index.html              # fallback for / where the Worker doesn't run
│   ├── 404.html  es/404.html   # not-found pages, English and Spanish
│   ├── og-image.png  og-image.es.png
│   ├── site.webmanifest  site.es.webmanifest
│   ├── fonts/                  # Jersey 20 (WOFF2) and its licence
│   ├── robots.txt  favicons and app icons
├── branding/                   # logo sources, for scripts/icons.sh
├── cloudflare/
│   ├── worker.js               # root Accept-Language redirect (+ worker.test.ts)
│   └── wrangler.toml           # Worker name and entry, not used for deploying
├── scripts/
│   ├── deploy.js               # sitemap + zip the build
│   └── icons.sh                # renders the logo, sun and link previews from branding/
├── vite.config.ts              # SvelteKit, CSP, prerendering, Paraglide, Vitest
├── LICENSE                     # MIT, for the code
└── package.json
```

---

## Data

- Weather and UV data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0).
- Place search by Open-Meteo's geocoding API, with data from [GeoNames](https://www.geonames.org/) (CC BY 4.0).
- Names of your own location by [Nominatim](https://nominatim.org/), with data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL).

---

## Changelog & versions

What changed in each version is in [`CHANGELOG.md`](CHANGELOG.md), and what's next in
[`BACKLOG.md`](BACKLOG.md). Versions follow [Semantic Versioning](https://semver.org/); the
changelog says what counts as major, minor and patch for a website.

To release: move the changelog's Unreleased items under a new version and date, set the same
version in `package.json`, commit, deploy, and tag that commit `vX.Y.Z`.

## Author

**Miguel Payá Vañó**, Full-Stack Developer (Alcoy, Spain)

- 🌐 [miguelpv.dev](https://miguelpv.dev)
- 💼 [LinkedIn](https://linkedin.com/in/miguel-payá-vañó)
- 🐙 [GitHub @miguelpv26](https://github.com/miguelpv26)
- 📦 [npm ~miguelpv](https://www.npmjs.com/~miguelpv)

## License

The **source code**, including the model in `src/lib/vitd-core/`, is released under the [MIT License](LICENSE): use it, learn from it, build on it. If it helps you, a mention is appreciated but never required.

The **content and branding** are © Miguel Payá Vañó and are **not** covered by the MIT license: the site's copy in English and Spanish, the pixel-art sun logo, the icons, the social cards and the "FarmD" name. In short: take the code, not the brand. 🙂

The Jersey 20 font is © The Soft Type Project Authors, under the [SIL Open Font License](static/fonts/OFL.txt).

Weather, UV and place data belong to their sources (see [Data](#data)) under their own licenses.
