/** One horizontal run of same-coloured pixels in a sprite: a single <rect>. */
export interface PixelRun {
	x: number;
	y: number;
	w: number;
	color: string;
}

/**
 * Turns a text sprite into rectangles for pixel-art SVG icons. Each string is a row and each
 * character a pixel: '.' is transparent, any other character is looked up in the palette.
 * Neighbouring pixels of one colour merge into one run, so a 16×16 icon stays a few dozen
 * <rect>s. Render them with shape-rendering="crispEdges" at a whole-number scale.
 */
export function sprite(
	rows: readonly string[],
	palette: Readonly<Record<string, string>>
): PixelRun[] {
	const runs: PixelRun[] = [];
	rows.forEach((row, y) => {
		let x = 0;
		while (x < row.length) {
			const ch = row[x]!;
			let end = x + 1;
			while (end < row.length && row[end] === ch) end++;
			if (ch !== '.') {
				const color = palette[ch];
				if (color === undefined) throw new Error(`Sprite colour "${ch}" is not in the palette`);
				runs.push({ x, y, w: end - x, color });
			}
			x = end;
		}
	});
	return runs;
}

/**
 * Sun, 11×11, shared by the forecast icons (WeatherIcon.svelte) and the theme button
 * (ThemeToggle.svelte), which each give it their own colour.
 */
export const SUN_ROWS = [
	'.....s.....',
	'.s...s...s.',
	'..s.....s..',
	'....sss....',
	'...sssss...',
	'ss.sssss.ss',
	'...sssss...',
	'....sss....',
	'..s.....s..',
	'.s...s...s.',
	'.....s.....'
] as const;

/** Crescent moon, 10×10, shared like the sun. */
export const MOON_ROWS = [
	'...MMMM...',
	'.MMMMM....',
	'.MMMM.....',
	'MMMM......',
	'MMMM......',
	'MMMM......',
	'MMMM......',
	'.MMMM.....',
	'.MMMMM....',
	'...MMMM...'
] as const;

/** Button icons, 9 pixels tall, drawn at 2× in the button's text colour (IconButton.svelte). */
export const BUTTON_ICONS = {
	/** A tray with an arrow out of it. */
	share: sprite(
		[
			'....s....',
			'...sss...',
			'..s.s.s..',
			'....s....',
			'....s....',
			'ss..s..ss',
			's.......s',
			's.......s',
			'sssssssss'
		],
		{ s: 'currentColor' }
	),
	/**
	 * Replace: two circular arrows with solid heads, one on each half of the circle. The same
	 * after a half turn, so both arrows match.
	 */
	replace: sprite(
		[
			'...sss.s.',
			'.ss...ss.',
			's....sss.',
			's........',
			's.......s',
			'........s',
			'.sss....s',
			'.ss...ss.',
			'.s.sss...'
		],
		{ s: 'currentColor' }
	),
	/** A floppy disk. */
	save: sprite(
		[
			'sssssss..',
			's.s..s.s.',
			's.s..s..s',
			's.ssss..s',
			's.......s',
			's.sssss.s',
			's.s...s.s',
			's.s...s.s',
			'sssssssss'
		],
		{ s: 'currentColor' }
	)
} as const;

/** Map pin, 11×13, drawn in the current text colour. */
export const PIN = sprite(
	[
		'...ppppp...',
		'.ppppppppp.',
		'.ppp...ppp.',
		'ppp.....ppp',
		'ppp.....ppp',
		'ppp.....ppp',
		'.ppp...ppp.',
		'.ppppppppp.',
		'..ppppppp..',
		'...ppppp...',
		'....ppp....',
		'....ppp....',
		'.....p.....'
	],
	{ p: 'currentColor' }
);
