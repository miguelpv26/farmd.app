# Changelog

What changed in FarmD, newest first. Items done from `BACKLOG.md` move here.

The format follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/), and versions
follow [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html). FarmD is a website, not
a library, so its "public API" is what people keep from it:

- **Major**: something saved stops working: settings in the browser, a saved dummy, or a shared
  or bookmarked link (`/en/`, `/es/`, the share link's parameters).
- **Minor**: something new to see or do, or a change to the results' model.
- **Patch**: fixes and wording, with nothing new.

While the version starts with 0, FarmD isn't shared widely yet (`BACKLOG.md`, item 3) and any
release may break things; 1.0.0 comes with that. The version lives in `package.json`, and each
release gets a git tag `vX.Y.Z` on the commit that was deployed.

## [Unreleased]

## [0.3.0] - 2026-12-14

### Added

- **Your location has a name.** "Use my location" shows the place ("Catamarruch", with
  "Valencian Community, Spain" under it) instead of coordinates. The name comes from
  OpenStreetMap's Nominatim, asked with the position rounded to about 1 km, once when the
  location is first used or moves, and is saved with the place. Without it (offline), the
  coordinates stand in.
  - Wide screens: "Your location: name", region and country under it, Change beside them.
  - Phones: a small "Your location" label above the name, a bigger name, and Change as an
    icon-only button centred on the block. Places you searched for have no label.
  - Change › Coordinates opens with the current position filled in.
- **Your location follows you.** Each time the page opens, FarmD checks the device's position
  again, only if the browser already allows it (it never asks on its own), and moves the place
  if you're more than 1 km away. "Use my location" is now always there, as "Update my location"
  once it's in use.
- **The altitude of your location.** When the device gives no measured altitude (most
  computers, phones placed by Wi-Fi, or a 0 m without accuracy), the ground height comes from
  Open-Meteo's elevation service, at the same 5 km rounding as the forecast. A GPS altitude
  with its accuracy is used as is.
- About: a privacy paragraph on Nominatim and the location refresh, OpenStreetMap's privacy
  policy, and the ODbL credit.

### Changed

- **Clouds hour by hour.** The result follows the forecast's clouds through the session, the
  same ones the day strip draws, instead of the start hour's for the whole time. The sentence
  gives the range: "From 09:00 to 15:00, clouds let through 20–95% of the clear-sky UV."
- **The From and Until handles.** The one you hover, drag or focus comes on top; at rest From
  does, so its minutes stay readable when the two meet.
- Until's hours and minutes before From are switched off, and switched-off options are now
  clearly dimmed in dark mode too.
- The page under the Share dialog no longer scrolls, without shifting sideways.

### Fixed

- `pnpm dev` answered 500 after a reload once `pnpm build` had run: both wrote Paraglide's
  messages to the same folder in different layouts. Both now use the same one.
- The forecast was asked for again (and the first request cancelled) when your location got its
  name or height.
- The altitude stayed at the previous place's when you used your location without a measured
  altitude.
- Hosting (Cloudflare rule, not in the repo): "not found" answers were kept by browsers for a
  year under `/_app/immutable/` and `/fonts/`, so a stylesheet missed once stayed missing. They
  now come with `Cache-Control: no-store`.

## [0.2.0] - 2026-12-09

### Changed

- The chosen place shows first, with the search behind a Change button.
- Tidier calculator: place and surroundings together, a compact sky panel, tooltips in the top
  layer.

### Fixed

- The forecast says there is no UV at night instead of giving a cloud percentage.

## [0.1.0] - 2026-12-08

### Added

- First version: SvelteKit static site in English and Spanish, with the vitamin D model.
- The calculator: place, time, skin, exposure and live results.
- A dummy to tap the body parts you cover, in two steps, that can be saved.
- Daily intake comparison, the sky picker with weather icons, the sex picker.
- Coordinates shown for an unnamed location.

### Changed

- 24-hour times and day-month-year dates.

### Fixed

- Contradictory verdicts when the sun is low.
