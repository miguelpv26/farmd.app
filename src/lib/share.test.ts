import { describe, expect, it } from 'vitest';
import {
	CARD_HEIGHT,
	CARD_WIDTH,
	GROUNDS,
	LEAF,
	SITE,
	SPROUT_ROWS,
	drawShareCard,
	fitFontSize,
	type CardContext,
	type ShareCard
} from './share.js';
import type { Surface } from './vitd-core/types.js';

/** A stand-in 2D context: glyphs half as wide as the font size, every call recorded. */
function fakeContext() {
	const texts: { text: string; x: number; y: number; size: number; color: string }[] = [];
	const rects: { x: number; y: number; w: number; h: number; color: string }[] = [];
	const size = (font: string) => Number(/(\d+)px/.exec(font)?.[1]);
	const ctx = {
		fillStyle: '',
		font: '',
		textBaseline: 'alphabetic',
		fillRect: (x: number, y: number, w: number, h: number) =>
			rects.push({ x, y, w, h, color: ctx.fillStyle }),
		fillText: (text: string, x: number, y: number) =>
			texts.push({ text, x, y, size: size(ctx.font), color: ctx.fillStyle }),
		measureText: (text: string) => ({ width: text.length * size(ctx.font) * 0.5 })
	};
	return { ctx: ctx as unknown as CardContext, texts, rects };
}

const card: ShareCard = {
	lead: 'I farmed',
	amount: '1,200–2,400',
	unit: 'IU of vitamin D',
	time: 'in 20 min of sun',
	daily: '77%–178% of the daily minimum',
	where: 'Valencia, 11 December 2026',
	sky: 'clear',
	surface: 'grass'
};
const words = [card.lead, card.amount, card.unit, card.time, card.daily, card.where];
const SURFACES = Object.keys(GROUNDS) as Surface[];
/** Above this line only the sky and the text are drawn: the ground and its tiles start lower. */
const GROUNDS_TOP_GUARD = 1100;

describe('share card', () => {
	it('keeps the largest size that fits, and shrinks text that does not', () => {
		const { ctx } = fakeContext();
		expect(fitFontSize(ctx, 'short', 700, 100, 1000)).toBe(100);
		// 40 glyphs at 100 px are 2000 px wide: half the size fits 1000 px.
		expect(fitFontSize(ctx, 'x'.repeat(40), 700, 100, 1000)).toBe(50);
	});

	it('writes every line, the address last, all inside the card', () => {
		const { ctx, texts } = fakeContext();
		drawShareCard(ctx, card);
		expect(texts.map((t) => t.text)).toEqual([...words, SITE]);
		for (const t of texts) {
			expect(t.x).toBeGreaterThan(0);
			expect(t.x + t.text.length * t.size * 0.5).toBeLessThanOrEqual(CARD_WIDTH - t.x);
			expect(t.y).toBeLessThan(CARD_HEIGHT);
		}
		const ys = texts.map((t) => t.y);
		expect(ys).toEqual([...ys].sort((a, b) => a - b));
	});

	it('shrinks a long amount instead of running off the card', () => {
		const { ctx, texts } = fakeContext();
		drawShareCard(ctx, { ...card, amount: '12,345,678–98,765,432' });
		const amount = texts.find((t) => t.text.startsWith('12,345'))!;
		expect(amount.text.length * amount.size * 0.5).toBeLessThanOrEqual(CARD_WIDTH - 2 * amount.x);
	});

	it('paints the whole card first, so nothing shows through', () => {
		const { ctx, rects } = fakeContext();
		drawShareCard(ctx, card);
		expect(rects[0]).toMatchObject({ x: 0, y: 0, w: CARD_WIDTH, h: CARD_HEIGHT });
	});

	it('draws every sky and ground within the card, top to bottom', () => {
		for (const surface of SURFACES) {
			for (const sky of ['clear', 'mostlyCloudy', 'thunderstorm', 'heavySnow'] as const) {
				const { ctx, rects } = fakeContext();
				drawShareCard(ctx, { ...card, sky, surface });
				for (const r of rects) {
					expect(r.y).toBeGreaterThanOrEqual(0);
					expect(r.y + r.h).toBeLessThanOrEqual(CARD_HEIGHT);
					// Ground tiles may run off the sides (the canvas clips them), but nothing else.
					if (r.y < GROUNDS_TOP_GUARD) {
						expect(r.x).toBeGreaterThanOrEqual(0);
						expect(r.x + r.w).toBeLessThanOrEqual(CARD_WIDTH);
					}
				}
			}
		}
	});

	it('plants seedlings on grass and soil only', () => {
		for (const surface of SURFACES) {
			const { ctx, rects } = fakeContext();
			drawShareCard(ctx, { ...card, surface });
			const leaves = rects.filter((r) => r.color === LEAF).length;
			if (surface === 'grass' || surface === 'soil') expect(leaves).toBeGreaterThan(0);
			else expect(leaves).toBe(0);
		}
	});

	it('writes the address in the ground ink', () => {
		for (const surface of SURFACES) {
			const { ctx, texts } = fakeContext();
			drawShareCard(ctx, { ...card, surface });
			expect(texts.at(-1)).toMatchObject({ text: SITE, color: GROUNDS[surface].ink });
		}
	});

	it('has rectangular ground tiles, 15 pixels wide', () => {
		for (const ground of Object.values(GROUNDS))
			for (const row of ground.tile) expect(row).toHaveLength(15);
	});

	it('has a rectangular, mirror-symmetric seedling', () => {
		for (const row of SPROUT_ROWS) {
			expect(row).toHaveLength(SPROUT_ROWS[0].length);
			expect([...row].reverse().join('')).toBe(row);
		}
	});
});
