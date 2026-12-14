import { describe, expect, it } from 'vitest';
import { exposedFraction } from '#lib/vitd-core/body.js';
import {
	isOutfit,
	counterpart,
	isPose,
	nextCoverage,
	parseOverrides,
	patchesOf,
	sameSetup,
	skinFor,
	STARTER_SETUPS,
	type Outfit
} from './outfit';

const naked: Outfit = {
	hair: 'none',
	hat: 'none',
	top: 'none',
	bottom: 'swimwear',
	feet: 'barefoot'
};

describe('skinFor', () => {
	it('leaves everything but the swimwear bare on a bald swimmer', () => {
		const skin = skinFor(naked);
		expect(skin.scalp).toBe(1);
		expect(skin.chest).toBe(1);
		expect(skin.groin).toBe(0);
	});

	it('covers the bum with any bottom, and leaves the lower back to the top', () => {
		for (const bottom of ['shorts', 'knee', 'trousers'] as const) {
			const skin = skinFor({ ...naked, bottom });
			expect(skin.buttocks).toBe(0);
			expect(skin.lowerBack).toBe(1);
		}
		expect(skinFor({ ...naked, top: 'tshirt' }).lowerBack).toBe(0);
	});

	it('lets the most covering piece win where pieces overlap', () => {
		const skin = skinFor({ ...naked, hair: 'full', hat: 'cap' });
		expect(skin.scalp).toBe(0);
	});

	it('uncovers more skin as clothing gets lighter', () => {
		const office: Outfit = {
			hair: 'full',
			hat: 'none',
			top: 'longSleeves',
			bottom: 'trousers',
			feet: 'shoes'
		};
		const summer: Outfit = {
			hair: 'full',
			hat: 'none',
			top: 'tshirt',
			bottom: 'shorts',
			feet: 'sandals'
		};
		const beach: Outfit = {
			hair: 'full',
			hat: 'none',
			top: 'none',
			bottom: 'swimwear',
			feet: 'barefoot'
		};
		const fractions = [office, summer, beach].map((o) => exposedFraction(skinFor(o)));
		expect(fractions[0]).toBeLessThan(fractions[1]!);
		expect(fractions[1]).toBeLessThan(fractions[2]!);
		expect(fractions[0]).toBeGreaterThan(0.05); // face, neck, hands
		expect(fractions[2]).toBeGreaterThan(0.85);
	});

	it('shades the face under a wide brim more than under a cap', () => {
		expect(skinFor({ ...naked, hat: 'wide' }).face).toBeLessThan(
			skinFor({ ...naked, hat: 'cap' }).face
		);
	});
});

describe('overrides', () => {
	it('win over the outfit, both ways', () => {
		const skin = skinFor({ ...naked, top: 'tshirt' }, { chest: 1, thighsFront: 0 });
		expect(skin.chest).toBe(1);
		expect(skin.thighsFront).toBe(0);
		expect(skin.abdomen).toBe(0);
	});

	it('can leave someone fully naked', () => {
		expect(skinFor({ ...naked, bottom: 'none' }).groin).toBe(1);
	});

	it('are kept only when valid', () => {
		expect(parseOverrides({ chest: 1, face: 0.5, neckBack: 0.3, wings: 1 })).toEqual({
			chest: 1,
			face: 0.5
		});
	});

	it('cycle bare → half → covered → bare, and pair front with back', () => {
		expect(nextCoverage(1)).toBe(0.5);
		expect(nextCoverage(0.4)).toBe(0); // a T-shirt sleeve leaves 0.4 bare
		expect(nextCoverage(0)).toBe(1);
		expect(counterpart('chest')).toBe('upperBack');
		expect(counterpart('soles')).toBe('feetTop');
		expect(counterpart('groin')).toBe('buttocks');
		expect(counterpart('face')).toBeUndefined();
	});

	it('the pieces know which parts they touch', () => {
		expect(patchesOf('feet').has('soles')).toBe(true);
		expect(patchesOf('feet').has('face')).toBe(false);
	});
});

describe('STARTER_SETUPS', () => {
	it('are all valid and all different', () => {
		for (const s of STARTER_SETUPS) {
			expect(isOutfit(s.outfit)).toBe(true);
			expect(isPose(s.pose)).toBe(true);
		}
		for (let i = 0; i < STARTER_SETUPS.length; i++)
			for (let j = i + 1; j < STARTER_SETUPS.length; j++)
				expect(sameSetup(STARTER_SETUPS[i]!, STARTER_SETUPS[j]!)).toBe(false);
	});
});

describe('sameSetup', () => {
	it('ignores the facing when the posture averages over every direction', () => {
		const a = STARTER_SETUPS[0]!;
		expect(sameSetup(a, { ...a, pose: { posture: 'moving', facing: 'away' } })).toBe(true);
		expect(
			sameSetup(
				{ ...a, pose: { posture: 'standing', facing: 'sun' } },
				{ ...a, pose: { posture: 'standing', facing: 'away' } }
			)
		).toBe(false);
	});
});

describe('isOutfit / isPose', () => {
	it('reject unknown pieces and options', () => {
		expect(isOutfit({ ...naked, hat: 'helmet' })).toBe(false);
		expect(isOutfit({ hair: 'full' })).toBe(false);
		expect(isPose({ posture: 'flying', facing: 'sun' })).toBe(false);
	});
});
