#!/usr/bin/env bash
# Renders images in static/ from the two logos in branding/:
#   logo-mark.png     the sun with the D: header and 404 logo, sun.png, favicon.svg and the
#                     Android app icons (web-app-manifest-*.png)
#   logo-stacked.png  the sun over the "FarmD" wordmark: the link previews (og-image*.png)
#
# The sources are 1254 px drawings with soft edges and faint stray pixels. Each is cleaned to
# flat pixel art first: every pixel is either fully see-through or one of the two logo colours.
# Small sizes are then averaged down (box filter), which keeps the blocks' edges as sharp as
# the size allows.
#
# favicon.ico, favicon-96x96.png and apple-touch-icon.png are not made here: they come from
# realfavicongenerator.net.
#
# Needs ImageMagick 7 (magick). Run from anywhere: bash scripts/icons.sh
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
src="$root/branding"
out="$root/static"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

ORANGE='#fb8e3a' # the logo's sun orange, also the manifests' theme_color
CREAM='#f4e6d3'  # the wordmark's "Farm", the dark theme's text
ICON_BG='#0d0803' # the logo's near-black: the link previews' background
APP_BG='#17130e'  # the dark theme's background: the Android icons and the favicon's disc
# Relative, from branding/: FreeType on Windows cannot open a path with non-ASCII characters.
FONT='jersey-20-regular.ttf'

# A point inside the D's see-through outline, on the 1254 px mark.
D_SEED='570,620'

# layer <mask> <colour> <out>: the colour wherever the mask is white, see-through elsewhere.
layer() {
	magick "$1" \( +clone -fill "$2" -colorize 100 \) +swap -alpha off -compose CopyOpacity \
		-composite "$3"
}

# --- Clean sources ------------------------------------------------------------------------

# Opaque where the drawing is at least half opaque.
magick "$src/logo-mark.png" -alpha extract -threshold 50% "$tmp/mark-mask.png"
# The mark is one colour: orange through the mask.
layer "$tmp/mark-mask.png" "$ORANGE" "$tmp/mark.png"
magick "$tmp/mark.png" -trim +repage "$tmp/mark-trim.png"
# The sun alone: the D's outline filled in, for the weather icons (WeatherIcon.svelte).
magick "$tmp/mark-mask.png" -fill white -draw "color $D_SEED floodfill" "$tmp/sun-mask.png"
layer "$tmp/sun-mask.png" "$ORANGE" "$tmp/sun.png"
magick "$tmp/sun.png" -trim +repage "$tmp/sun-trim.png"

# The stacked logo has two colours: cream where the drawing is pale (its blue is high), orange
# elsewhere.
magick "$src/logo-stacked.png" -alpha extract -threshold 50% "$tmp/stacked-mask.png"
magick "$src/logo-stacked.png" -alpha off -channel B -separate +channel -threshold 50% \
	"$tmp/stacked-pale.png"
magick "$tmp/stacked-mask.png" "$tmp/stacked-pale.png" -compose Multiply -composite \
	"$tmp/cream-mask.png"
magick "$tmp/stacked-mask.png" \( "$tmp/stacked-pale.png" -negate \) -compose Multiply -composite \
	"$tmp/orange-mask.png"
layer "$tmp/orange-mask.png" "$ORANGE" "$tmp/stacked-orange.png"
layer "$tmp/cream-mask.png" "$CREAM" "$tmp/stacked-cream.png"
magick "$tmp/stacked-orange.png" "$tmp/stacked-cream.png" -compose Over -composite -trim +repage \
	"$tmp/stacked-trim.png"

# square <in> <size> <content size> <background> <out>: centred on a square canvas.
square() {
	magick "$1" -filter Box -resize "${3}x${3}" -background "$4" -gravity center \
		-extent "${2}x${2}" "$5"
}

# --- Header, 404 pages, weather icons -----------------------------------------------------
square "$tmp/mark-trim.png" 128 128 none "$out/logo-mark.png"
square "$tmp/sun-trim.png" 128 128 none "$out/sun.png"

# --- Android app icons ---------------------------------------------------------------------
# Maskable: the launcher crops them to its own shape. The W3C safe zone is a circle 80% wide,
# but Android launchers show only the middle two thirds (72 of 108 dp). The mark's diagonal
# rays reach furthest, 0.54 of its width from its centre: at 56% of the icon they stay within
# 30% of the centre, inside that circle with a margin.
for s in 192 512; do
	square "$tmp/mark-trim.png" "$s" "$((s * 56 / 100))" "$APP_BG" \
		"$out/web-app-manifest-${s}x${s}.png"
done

# --- favicon.svg --------------------------------------------------------------------------
# The mark as vector rectangles (a few kB, unlike a PNG wrapped in SVG): on a dark disc in a
# light browser theme, on its own in a dark one. It follows the browser's theme, not the
# site's theme button. Browsers that ignore SVG favicons use favicon.ico and favicon-96x96.png.
# The mark is traced on a 96 px grid: each run of opaque pixels in a row becomes a rectangle,
# grown downwards while the rows below repeat it.
GRID=96
magick "$tmp/mark-trim.png" -filter Box -resize "${GRID}x${GRID}" -background none -gravity center \
	-extent "${GRID}x${GRID}" -alpha extract -threshold 50% -depth 8 txt:- |
	awk -v n="$GRID" -F'[,: ]+' '
		NR > 1 { on[$1, $2] = ($0 ~ /#FFFFFF|white|gray\(255\)/) }
		END {
			for (y = 0; y < n; y++) {
				x = 0
				while (x < n) {
					if (!on[x, y]) { x++; continue }
					x0 = x; while (x < n && on[x, y]) x++
					runs[y] = runs[y] " " x0 ":" x
				}
			}
			for (y = 0; y < n; y++) {
				k = split(runs[y], r, " ")
				for (i = 1; i <= k; i++) {
					if (done[y, r[i]]) continue
					split(r[i], b, ":"); h = 1
					while (y + h < n && index(runs[y + h] " ", " " r[i] " ")) { done[y + h, r[i]] = 1; h++ }
					printf "M%d %dh%dv%dh-%dz", b[1], y, b[2] - b[1], h, b[2] - b[1]
				}
			}
		}' >"$tmp/mark-path.txt"
# The disc has the margins of the generator's version: the mark is 76% of its width.
pad=15
size=$((GRID + 2 * pad))
cat >"$out/favicon.svg" <<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-$pad -$pad $size $size"><style>@media (prefers-color-scheme:dark){.disc{display:none}}</style><circle class="disc" cx="$((GRID / 2))" cy="$((GRID / 2))" r="$((size / 2))" fill="$APP_BG"/><path fill="$ORANGE" d="$(cat "$tmp/mark-path.txt")"/></svg>
SVG

# --- Link previews (Open Graph / Twitter), 1200x630 ---------------------------------------
# The stacked logo at the left, the lead and the address at the right, in the site's font.
# $' ' is a non-breaking space: it keeps "vitamin D3" on one line.
og() {
	local file="$1" lead="$2"
	(cd "$src" && magick -size 1200x630 "xc:$ICON_BG" \
		\( "$tmp/stacked-trim.png" -filter Box -resize 470x470 \) -gravity west -geometry +70+0 \
		-composite \
		\( -size 560x -background none -fill "$CREAM" -font "$FONT" -pointsize 52 \
		-interline-spacing 4 caption:"$lead" \) -gravity northwest -geometry +590+170 -composite \
		-fill "$ORANGE" -font "$FONT" -pointsize 52 -annotate +590+440 'farmd.app' \
		"$out/$file")
}
og og-image.png "A calculator for how much vitamin"$' '"D3 your skin makes in the Sun, and how long until you burn."
og og-image.es.png "Una calculadora de cuánta vitamina"$' '"D3 produce tu piel al Sol, y cuánto falta para quemarte."

echo "Wrote icons and link previews to $out"
