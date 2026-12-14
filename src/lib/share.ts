import { sprite, type PixelRun } from './pixel.js';
import type { SkyKind } from './sky.js';
import type { Surface } from './vitd-core/types.js';
import { weatherLayers } from './weather-icon.js';

/**
 * The share card: a 1080×1350 (4:5) PNG drawn on a canvas in the browser, so nothing leaves
 * the device until the person shares or saves it. It always uses the dark palette of the logo
 * and link previews, whatever the page's theme. The sky icon at the top is the one the
 * calculation used, and the ground at the bottom is the surface picked.
 *
 * Everything is drawn with canvas primitives: the page's CSP (img-src 'self') blocks blob: and
 * data: images, so neither an SVG nor a preview <img> can be used; the canvas is the preview.
 */
export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;
export const SITE = 'farmd.app';
export const SITE_URL = `https://${SITE}`;
export const CARD_FILE_NAME = 'farmd-vitamin-d.png';

/** What the card shows: its words, already translated and formatted, and the scene. */
export interface ShareCard {
	/** "I farmed" */
	lead: string;
	/** "1,200–2,400" */
	amount: string;
	/** "IU of vitamin D" */
	unit: string;
	/** "in 20 min of sun" */
	time: string;
	/** "77%–178% of the daily intake" */
	daily: string;
	/** "Valencia, 11 December 2026", or just the date. */
	where: string;
	/** The sky the result was worked out for, always shown by day. */
	sky: SkyKind;
	surface: Surface;
}

// Dark tokens from src/lib/styles/tokens.css.
const COLORS = {
	bg: '#17130e',
	text: '#f5ecdd',
	muted: '#c2b5a2',
	accent: '#ffa64d'
} as const;

/** The site's font (tokens.css). A canvas only uses it once loaded: see SHARE_FONT. */
const FONT = "'Jersey 20', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
/** For document.fonts.load(): the card is drawn again once this has loaded. */
export const SHARE_FONT = "64px 'Jersey 20'";
const MARGIN = 96;
const TEXT_WIDTH = CARD_WIDTH - 2 * MARGIN;
/** Size of one pixel of the ground and seedlings. */
const PIXEL = 12;
const GROUND_TOP = CARD_HEIGHT - 16 * PIXEL;
/** Ground tiles are 15 pixels wide, so six of them span the card. */
const TILE = 15 * PIXEL;
/** Size of one pixel of the sky icon: 16 of them make it 288 px. */
const SKY_PIXEL = 18;

/** A seedling, 7×6, planted along the ground on grass and soil. */
export const SPROUT_ROWS = [
	'll...ll',
	'lll.lll',
	'.llsll.',
	'...s...',
	'...s...',
	'...s...'
] as const;
export const LEAF = '#9cb54a';
const SPROUT = sprite(SPROUT_ROWS, { l: LEAF, s: '#6f8a2c' });

/**
 * One kind of ground: a fill, and a 15-pixel-wide tile repeated along its top edge. The tile's
 * first `lift` rows stand above the ground line (grass blades, a dune, a wave crest, a drift);
 * texture stays in the top rows so the address below reads cleanly. Light grounds take a dark
 * ink for the address: 3.8:1 on sand, 7:1 on snow (3:1 needed at this size).
 */
interface Ground {
	fill: string;
	ink: string;
	lift: number;
	tile: readonly string[];
	palette: Readonly<Record<string, string>>;
	seedlings: boolean;
}

const DARK_INK = '#7a3d00';

export const GROUNDS: Record<Surface, Ground> = {
	soil: {
		fill: '#2b2016',
		ink: COLORS.accent,
		lift: 0,
		// A furrow under each seedling, and a few pebbles.
		tile: [
			'...............',
			'fffffff........',
			'...............',
			'..........p....',
			'...............',
			'....p.......p..'
		],
		palette: { f: '#211910', p: '#3a2c1e' },
		seedlings: true
	},
	grass: {
		fill: '#33461d',
		ink: COLORS.accent,
		lift: 1,
		tile: [
			'..g....g...g...',
			'ggggggggggggggg',
			'.g..g....g...g.',
			'...............',
			'.....d......d..',
			'...............',
			'..d.......d....'
		],
		palette: { g: '#6f8f33', d: '#27361a' },
		seedlings: true
	},
	concrete: {
		fill: '#3a3631',
		ink: COLORS.accent,
		lift: 0,
		// A kerb along the top, then paving slabs.
		tile: [
			'lllllllllllllll',
			'..............j',
			'..............j',
			'..............j',
			'..............j',
			'jjjjjjjjjjjjjjj'
		],
		palette: { l: '#4a453f', j: '#2a2723' },
		seedlings: false
	},
	sand: {
		fill: '#c9a66b',
		ink: DARK_INK,
		lift: 1,
		tile: [
			'.....lllll.....',
			'lllllllllllllll',
			'...d.......d...',
			'.........d.....',
			'.d.............',
			'......d.....d..'
		],
		palette: { l: '#dcc08a', d: '#a98a55' },
		seedlings: false
	},
	water: {
		fill: '#1d3f5c',
		ink: COLORS.accent,
		lift: 1,
		// A wave crest, then ripples.
		tile: [
			'....www........',
			'www....wwwwwwww',
			'...............',
			'.......lll.....',
			'...............',
			'..lll......lll.'
		],
		palette: { w: '#5b9bd0', l: '#2e5d85' },
		seedlings: false
	},
	snow: {
		fill: '#e6ecf0',
		ink: DARK_INK,
		lift: 1,
		tile: [
			'....wwwww......',
			'wwwwwwwwwwwwwww',
			'..s.......s....',
			'......s.......s',
			'.s.........s...'
		],
		palette: { w: '#fbfdff', s: '#c3cfd8' },
		seedlings: false
	}
};

const TILES = Object.fromEntries(
	Object.entries(GROUNDS).map(([surface, g]) => [surface, sprite(g.tile, g.palette)])
) as Record<Surface, PixelRun[]>;

/** The 2D-context methods the card uses, so tests can pass a stand-in. */
export type CardContext = Pick<
	CanvasRenderingContext2D,
	'fillStyle' | 'font' | 'textBaseline' | 'fillRect' | 'fillText' | 'measureText'
>;

function drawSprite(ctx: CardContext, runs: PixelRun[], x: number, y: number, scale: number) {
	for (const run of runs) {
		ctx.fillStyle = run.color;
		ctx.fillRect(x + run.x * scale, y + run.y * scale, run.w * scale, scale);
	}
}

/** Largest whole font size, up to max, at which the text fits in width. */
export function fitFontSize(
	ctx: CardContext,
	text: string,
	weight: number,
	max: number,
	width: number = TEXT_WIDTH
): number {
	ctx.font = `${weight} ${max}px ${FONT}`;
	const measured = ctx.measureText(text).width;
	return measured <= width ? max : Math.floor((max * width) / measured);
}

function line(
	ctx: CardContext,
	text: string,
	opts: { y: number; weight: number; size: number; color: string }
): number {
	const size = fitFontSize(ctx, text, opts.weight, opts.size);
	ctx.font = `${opts.weight} ${size}px ${FONT}`;
	ctx.fillStyle = opts.color;
	ctx.fillText(text, MARGIN, opts.y);
	return size;
}

function drawGround(ctx: CardContext, surface: Surface) {
	const ground = GROUNDS[surface];
	ctx.fillStyle = ground.fill;
	ctx.fillRect(0, GROUND_TOP, CARD_WIDTH, CARD_HEIGHT - GROUND_TOP);

	// Six seedlings, centred, one at the left of every tile: none cut off by the edge.
	const sproutWidth = SPROUT_ROWS[0].length * PIXEL;
	const first = (CARD_WIDTH - 5 * TILE - sproutWidth) / 2;
	const tileTop = GROUND_TOP - ground.lift * PIXEL;
	for (let x = first - TILE; x < CARD_WIDTH; x += TILE) {
		drawSprite(ctx, TILES[surface], x, tileTop, PIXEL);
	}
	if (ground.seedlings) {
		const top = GROUND_TOP - SPROUT_ROWS.length * PIXEL;
		for (let i = 0; i < 6; i++) drawSprite(ctx, SPROUT, first + i * TILE, top, PIXEL);
	}
	return ground.ink;
}

/** Ground tiles run off both edges of the card; the canvas clips them. */
export function drawShareCard(ctx: CardContext, card: ShareCard): void {
	ctx.textBaseline = 'alphabetic';
	ctx.fillStyle = COLORS.bg;
	ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

	// The sky the harvest happened under, its left edge on the text's margin when clear.
	const skyOrigin = MARGIN - 2 * SKY_PIXEL;
	for (const [runs, x, y] of weatherLayers(card.sky)) {
		drawSprite(ctx, runs, skyOrigin + x * SKY_PIXEL, skyOrigin + y * SKY_PIXEL, SKY_PIXEL);
	}

	// The harvest, top to bottom: lead, amount, unit, then the session's details.
	line(ctx, card.lead, { y: 480, weight: 600, size: 64, color: COLORS.text });
	const amount = line(ctx, card.amount, { y: 650, weight: 900, size: 176, color: COLORS.accent });
	const unitY = 650 + Math.max(72, Math.round(amount * 0.5));
	line(ctx, card.unit, { y: unitY, weight: 700, size: 72, color: COLORS.text });
	line(ctx, card.time, { y: unitY + 88, weight: 500, size: 46, color: COLORS.muted });
	line(ctx, card.daily, { y: unitY + 152, weight: 700, size: 46, color: COLORS.text });
	// Where and when stand a little apart from the harvest itself.
	line(ctx, card.where, { y: unitY + 240, weight: 500, size: 46, color: COLORS.muted });

	// The ground, with the address on it.
	const ink = drawGround(ctx, card.surface);
	line(ctx, SITE, { y: CARD_HEIGHT - 64, weight: 800, size: 64, color: ink });
}
