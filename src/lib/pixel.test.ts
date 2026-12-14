import { describe, expect, it } from 'vitest';
import { BUTTON_ICONS, MOON_ROWS, SUN_ROWS, sprite } from './pixel';

describe('shared sprites', () => {
	it('are rectangular', () => {
		for (const rows of [SUN_ROWS, MOON_ROWS]) {
			expect(new Set(rows.map((row) => row.length)).size).toBe(1);
		}
	});

	it('fill the whole box of every button icon, which IconButton sizes from the sprite', () => {
		for (const runs of Object.values(BUTTON_ICONS)) {
			expect(Math.min(...runs.map((r) => r.x))).toBe(0);
			expect(Math.min(...runs.map((r) => r.y))).toBe(0);
			// All 9 pixels tall, so every icon lines up with its label; at most 11 wide.
			expect(Math.max(...runs.map((r) => r.y)) + 1).toBe(9);
			expect(Math.max(...runs.map((r) => r.x + r.w))).toBeLessThanOrEqual(11);
		}
	});

	it('draw the replace arrows the same after a half turn', () => {
		const grid = Array.from({ length: 9 }, () => Array<string>(9).fill('.'));
		for (const r of BUTTON_ICONS.replace) for (let x = r.x; x < r.x + r.w; x++) grid[r.y]![x] = 's';
		const drawn = grid.map((row) => row.join(''));
		const turned = [...drawn].reverse().map((row) => [...row].reverse().join(''));
		expect(turned).toEqual(drawn);
	});

	it('draw a sun that is the same mirrored either way', () => {
		const flipped = SUN_ROWS.map((row) => [...row].reverse().join(''));
		expect(flipped).toEqual([...SUN_ROWS]);
		expect([...SUN_ROWS].reverse()).toEqual([...SUN_ROWS]);
	});
});

describe('sprite', () => {
	it('merges neighbouring pixels of one colour and skips transparent ones', () => {
		expect(sprite(['aab.', '.a.a'], { a: '#f00', b: '#00f' })).toEqual([
			{ x: 0, y: 0, w: 2, color: '#f00' },
			{ x: 2, y: 0, w: 1, color: '#00f' },
			{ x: 1, y: 1, w: 1, color: '#f00' },
			{ x: 3, y: 1, w: 1, color: '#f00' }
		]);
	});

	it('refuses a character missing from the palette', () => {
		expect(() => sprite(['ax'], { a: '#f00' })).toThrow('"x"');
	});
});
