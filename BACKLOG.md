# Backlog

What's next for FarmD, in the suggested order. Each item says why it matters and where to
start. When an item is done, move it to `CHANGELOG.md`; add new ones where they fit in the order.

## 1. The answer on the day strip

The question people bring is "how long should I stay out, and when?". The strip can answer it:

- a mark where the session reaches the day's vitamin D target;
- a mark where the skin would start to burn, in the very-high UV line's red
  (`--color-warning`);
- later, maybe, a "suggest a time" action: the shortest window that reaches the target without
  burning.

The result already follows the forecast clouds hour by hour, the same ones the strip draws, so
the marks can come straight from the model (`estimateExposure` in
`src/lib/vitd-core/synthesis.ts`).

## 2. End-to-end tests

The picker's behaviour has only been checked with throwaway scripts: dragging each edge and the
window, which edge comes on top where they overlap, Until's options before From switched off,
both languages, light and dark, phone widths, and `pnpm dev` still serving after a build. So has
the result under a forecast whose clouds change during the session (served by Playwright in
place of Open-Meteo's), and so has your own location:

- naming it (Nominatim answering, failing, a name saved from before) and the phone layout with
  its label;
- its ground height (no altitude from the device, a 0 m altitude without accuracy, a real GPS
  altitude, the lookup failing);
- the quiet refresh when you've moved more than 1 km;
- the forecast asked for only once per place;
- the page staying put under the Share dialog.

A small Playwright suite in the repo would keep all of it working. `playwright-core` with the
installed Chrome is enough; mocked answers from Open-Meteo and Nominatim keep it offline.

## 3. Before sharing it widely

- **A link to the source code.** About says FarmD is open source
  (`about_privacy_open_source` in `messages/*.json`) but doesn't link to it. The license is
  decided: MIT for the code, content and branding reserved (`LICENSE`, README).
- **Real phones**, an iPhone with Safari above all: dragging on the strip with a finger, the
  system pickers for the dropdowns, and the font loading (`font-display: optional`). So far it's
  only been checked in desktop Chrome at phone widths. Also on a phone: "Use my location" with a
  real GPS fix (its altitude used, the name shown), and scrolling by touch under the Share dialog.
- **A screen reader pass** over the strip's sliders (From, Until, and the window itself).

## 4. Learn from the people using it

Users already pointed out the old 3-hour limit. A simple way to send feedback, and knowing who
uses FarmD (outdoor workers? people low in vitamin D?), would decide what comes after item 1.

## Later, not now

- **A vitamin D curve on the strip**: the UV weighted for vitamin D (UV × `vitaminDRatio`), next
  to the UV index. It was built and taken out to keep the strip simple. `vitaminDRatio` is an
  approximate table; a proper curve would come from action spectra. Worth another look only
  after item 1.
- **The sky panel's heading for the whole session**: it names the start hour's sky only
  ("Forecast for 09:00: Overcast."), while the sentence under it already gives the range over the
  session. Something like "Overcast, then mostly clear" needs wording for every pair of skies.
- **Clouds between forecast hours**: the strip and the model both change clouds on the hour, in
  steps. Smoothing them, if ever, goes in both at once, so they keep agreeing.
- **Nominatim's limits**: its usage policy allows at most one request a second and no heavy use.
  FarmD asks only when your location is first used or moves more than 1 km, and saves the name,
  so it's far below that. If FarmD grows a lot, look at another reverse geocoder or our own.
- **More on the About and Methodology pages**: not until it's asked for.
