import { MOON_ROWS, SUN_ROWS, sprite, type PixelRun } from './pixel.js';
import type { SkyKind } from './sky.js';

/**
 * The weather icons, as layers of pixel sprites on a 16×16 grid. Drawn as SVG by
 * WeatherIcon.svelte and on a canvas by the share card (share.ts), so both always match.
 * The sun and moon are shared with the theme button (pixel.ts); the sun is in the logo's orange.
 */

/** One sprite and the grid position of its top-left corner. */
export type Layer = [runs: PixelRun[], x: number, y: number];

export const SUN_ORANGE = '#fd8f1e';
const SUN = sprite(SUN_ROWS, { s: SUN_ORANGE });

const MOON_COLORS = { M: '#e8d48a' };
const MOON = sprite(MOON_ROWS, MOON_COLORS);
const SMALL_MOON = sprite(
	['..MMM.', '.MM...', 'MM....', 'MM....', '.MM...', '..MMM.'],
	MOON_COLORS
);

/** Cloud fill (c) and outline (k) by tone. */
const TONES = {
	light: { c: '#eef2f6', k: '#8e99a8' },
	mid: { c: '#c3ccd8', k: '#6f7b8b' },
	dark: { c: '#7b8796', k: '#47515e' }
} as const;
type Tone = keyof typeof TONES;

const CLOUD_ROWS = {
	big: [
		'.....kkkk.......',
		'....kcccck.kkk..',
		'..kkcccccckccck.',
		'.kccccccccccccck',
		'kcccccccccccccck',
		'kcccccccccccccck',
		'.kcccccccccccck.',
		'..kkkkkkkkkkkk..'
	],
	medium: [
		'....kkkk....',
		'...kcccckkk.',
		'.kkcccccccck',
		'kcccccccccck',
		'kcccccccccck',
		'.kkkkkkkkkk.'
	],
	small: ['...kkkk...', '.kkcccckk.', 'kcccccccck', 'kcccccccck', '.kkkkkkkk.']
};
type CloudSize = keyof typeof CLOUD_ROWS;
const cloud = (size: CloudSize, tone: Tone) => sprite(CLOUD_ROWS[size], TONES[tone]);

const DROP = sprite(['B', 'B'], { B: '#3b8fe0' });
const DOT = sprite(['B'], { B: '#3b8fe0' });
const FLAKE = sprite(['.F.', 'FFF', '.F.'], { F: '#8fc8f5' });
const HAIL = sprite(['HH', 'HH'], { H: '#a9d3f5' });
const BOLT = sprite(['..YY', '.YY.', 'YYYY', '.YY.', 'YY..', 'Y...'], { Y: '#f5c518' });
const FOG_LONG = sprite(['ffffffffffff'], { f: '#9aa5b3' });
const FOG_SHORT = sprite(['ffffffff'], { f: '#9aa5b3' });

/** How much of the sky the sun or moon keeps, by kind; absent = hidden behind cloud. */
const SUN_SHOWS: Partial<Record<SkyKind, 'full' | 'big' | 'half' | 'peek'>> = {
	clear: 'full',
	mostlyClear: 'big',
	partlyCloudy: 'half',
	mostlyCloudy: 'peek',
	showers: 'peek',
	snowShowers: 'peek'
};

const CLOUD: Partial<Record<SkyKind, 'small' | 'medium' | 'big' | 'double' | 'dark'>> = {
	mostlyClear: 'small',
	partlyCloudy: 'medium',
	mostlyCloudy: 'big',
	overcast: 'double',
	fog: 'big',
	drizzle: 'big',
	rain: 'big',
	heavyRain: 'dark',
	freezingRain: 'big',
	showers: 'big',
	snow: 'big',
	heavySnow: 'dark',
	snowShowers: 'big',
	thunderstorm: 'dark',
	hail: 'dark'
};

/** What falls from the cloud: sprites and their top-left corners, below the cloud. */
const BELOW: Partial<Record<SkyKind, Layer[]>> = {
	fog: [
		[FOG_LONG, 2, 12],
		[FOG_SHORT, 4, 14]
	],
	drizzle: [
		[DOT, 4, 12],
		[DOT, 8, 12],
		[DOT, 12, 12],
		[DOT, 6, 14],
		[DOT, 10, 14]
	],
	rain: [
		[DROP, 4, 12],
		[DROP, 8, 14],
		[DROP, 12, 12]
	],
	heavyRain: [
		[DROP, 2, 12],
		[DROP, 5, 14],
		[DROP, 8, 12],
		[DROP, 11, 14],
		[DROP, 14, 12]
	],
	freezingRain: [
		[DROP, 3, 12],
		[FLAKE, 6, 13],
		[DROP, 11, 12],
		[FLAKE, 12, 13]
	],
	snow: [
		[FLAKE, 2, 12],
		[FLAKE, 7, 13],
		[FLAKE, 12, 12]
	],
	heavySnow: [
		[FLAKE, 0, 12],
		[FLAKE, 4, 13],
		[FLAKE, 8, 12],
		[FLAKE, 12, 13]
	],
	thunderstorm: [
		[BOLT, 6, 10],
		[DROP, 2, 12],
		[DROP, 13, 12]
	],
	hail: [
		[BOLT, 6, 10],
		[HAIL, 2, 13],
		[HAIL, 12, 13]
	]
};
BELOW.showers = BELOW.rain;
BELOW.snowShowers = BELOW.snow;

/** Every sprite of an icon, back to front. A peeking sun reaches one pixel above the grid. */
export function weatherLayers(kind: SkyKind, night = false): Layer[] {
	const out: Layer[] = [];
	const below = BELOW[kind];
	/** Clouds sit higher when something falls from them. */
	const cloudY = below ? 3 : 5;

	// The sun moves up and left as more cloud covers it, or peeks out from behind it.
	if (!night) {
		switch (SUN_SHOWS[kind]) {
			case 'full':
				out.push([SUN, 2, 2]);
				break;
			case 'big':
				out.push([SUN, 1, 1]);
				break;
			case 'half':
				out.push([SUN, 0, 0]);
				break;
			case 'peek':
				out.push([SUN, 5, -1]);
				break;
		}
	} else {
		switch (SUN_SHOWS[kind]) {
			case 'full':
				out.push([MOON, 3, 3]);
				break;
			case 'big':
				out.push([MOON, 2, 2]);
				break;
			case 'half':
				out.push([MOON, 1, 1]);
				break;
			case 'peek':
				out.push([SMALL_MOON, 9, 1]);
				break;
		}
	}

	switch (CLOUD[kind]) {
		case 'small':
			out.push([cloud('small', 'light'), 6, 9]);
			break;
		case 'medium':
			out.push([cloud('medium', 'light'), 4, 7]);
			break;
		case 'big':
			out.push([cloud('big', 'mid'), 0, cloudY]);
			break;
		case 'double':
			out.push([cloud('medium', 'dark'), 3, 2], [cloud('big', 'mid'), 0, 6]);
			break;
		case 'dark':
			out.push([cloud('big', 'dark'), 0, cloudY]);
			break;
	}

	if (below) out.push(...below);
	return out;
}
