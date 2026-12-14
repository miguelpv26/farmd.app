import { describe, expect, it } from 'vitest';
import { PATCHES } from './body';
import { estimateExposure, HOLICK_IU, iuFromDose, vitaminDRatio } from './synthesis';
import type { ExposureInput } from './types';

const FACE_ARMS_HANDS = {
	face: 1,
	forearmsFront: 1,
	forearmsBack: 1,
	handsFront: 1,
	handsBack: 1
};

/** Madrid, 21 June, 13:00 CEST (11:00 UTC), 15 minutes, phototype III, moving around, face, forearms and hands uncovered. */
const madridSummer: ExposureInput = {
	latitude: 40.42,
	longitude: -3.7,
	altitudeMeters: 650,
	start: new Date('2026-06-21T11:00Z'),
	durationMinutes: 15,
	phototype: 3,
	age: 30,
	skin: FACE_ARMS_HANDS
};

const centre = (r: { iuLow: number; iuHigh: number }) => (r.iuLow + r.iuHigh) / 2;

describe('iuFromDose', () => {
	it("reproduces Holick's rule: ¼ MED on ¼ of the body ≈ 1000 IU", () => {
		expect(iuFromDose(0.25, 0.25, 20)).toBeCloseTo(HOLICK_IU, 5);
	});

	it('levels off for long exposures (previtamin D saturation)', () => {
		const short = iuFromDose(0.25, 0.25);
		const long = iuFromDose(1, 0.25);
		expect(long).toBeLessThan(short * 4);
		expect(iuFromDose(4, 0.25)).toBeLessThan(iuFromDose(2, 0.25) * 1.1);
	});
});

describe('vitaminDRatio', () => {
	it('is 1 for a high sun, falls with a low sun and is 0 at the horizon', () => {
		expect(vitaminDRatio(0)).toBe(1);
		expect(vitaminDRatio(60)).toBeLessThan(vitaminDRatio(30));
		expect(vitaminDRatio(90)).toBe(0);
		expect(vitaminDRatio(100)).toBe(0);
	});
});

describe('estimateExposure — sanity scenarios', () => {
	it('Madrid in June at midday: a few hundred IU, burn after roughly 40–90 min', () => {
		const r = estimateExposure(madridSummer);
		expect(r.iuLow).toBeGreaterThan(100);
		expect(r.iuHigh).toBeLessThan(1000);
		expect(r.minutesToBurn).toBeGreaterThan(40);
		expect(r.minutesToBurn).toBeLessThan(90);
		expect(r.noMeaningfulSynthesis).toBe(false);
		expect(r.shadowLongerThanHeight).toBe(false);
		expect(r.peakUvIndex).toBeGreaterThan(9);
	});

	it('Oslo in December at midday: no meaningful synthesis, shadow longer than height', () => {
		const r = estimateExposure({
			...madridSummer,
			latitude: 59.91,
			longitude: 10.75,
			altitudeMeters: 0,
			start: new Date('2026-12-21T11:00Z'),
			durationMinutes: 30
		});
		expect(r.noMeaningfulSynthesis).toBe(true);
		expect(r.shadowLongerThanHeight).toBe(true);
		expect(r.maxSunElevation).toBeLessThan(10);
	});

	it('makes nothing at night', () => {
		const r = estimateExposure({ ...madridSummer, start: new Date('2026-06-21T23:00Z') });
		expect(r.iuHigh).toBe(0);
		expect(r.minutesToBurn).toBeNull();
	});

	it('makes nothing and burns nothing with no skin uncovered, but still reports the UV each patch would get', () => {
		const r = estimateExposure({ ...madridSummer, skin: {} });
		expect(r.iuHigh).toBe(0);
		expect(r.minutesToBurn).toBeNull();
		expect(r.patchMed.face).toBeGreaterThan(0);
	});
});

describe('estimateExposure — each factor moves the result the right way', () => {
	const base = centre(estimateExposure(madridSummer));

	it('more skin → more vitamin D', () => {
		const more = estimateExposure({
			...madridSummer,
			skin: { ...FACE_ARMS_HANDS, upperArmsFront: 1, upperArmsBack: 1, lowerLegsFront: 1 }
		});
		expect(centre(more)).toBeGreaterThan(base);
	});

	it('darker phototype → less vitamin D and a later burn', () => {
		const light = estimateExposure(madridSummer);
		const dark = estimateExposure({ ...madridSummer, phototype: 6 });
		expect(centre(dark)).toBeLessThan(base);
		expect(dark.minutesToBurn ?? Infinity).toBeGreaterThan(light.minutesToBurn!);
	});

	it('older age → less vitamin D, same burn time', () => {
		const old = estimateExposure({ ...madridSummer, age: 75 });
		expect(centre(old)).toBeLessThan(base);
		expect(old.minutesToBurn).toBe(estimateExposure(madridSummer).minutesToBurn);
	});

	it('snow → more vitamin D and a faster burn than grass', () => {
		const snow = estimateExposure({ ...madridSummer, surface: 'snow' });
		expect(centre(snow)).toBeGreaterThan(base);
		expect(snow.minutesToBurn!).toBeLessThan(estimateExposure(madridSummer).minutesToBurn!);
	});

	it('clouds, sunscreen and late afternoon → less vitamin D', () => {
		expect(centre(estimateExposure({ ...madridSummer, cloudFactor: 0.5 }))).toBeLessThan(base);
		expect(centre(estimateExposure({ ...madridSummer, spf: 30 }))).toBeLessThan(base);
		expect(
			centre(estimateExposure({ ...madridSummer, start: new Date('2026-06-21T17:30Z') }))
		).toBeLessThan(base);
	});

	it('doubling the time gives less than double the vitamin D', () => {
		const doubled = estimateExposure({ ...madridSummer, durationMinutes: 30 });
		expect(centre(doubled)).toBeGreaterThan(base);
		expect(centre(doubled)).toBeLessThan(base * 2);
	});
});

describe('estimateExposure — verdicts describe the sun, not the session length', () => {
	// Madrid, 8 December, 13:00 CET: the sun peaks at ~27°, weak but not zero.
	const madridWinter: ExposureInput = {
		...madridSummer,
		start: new Date('2026-12-08T12:00Z'),
		skin: { ...FACE_ARMS_HANDS, neckFront: 1, neckBack: 1, lowerLegsFront: 1, lowerLegsBack: 1 }
	};

	it('gives the same verdict for 5 and 10 minutes', () => {
		const five = estimateExposure({ ...madridWinter, durationMinutes: 5 });
		const ten = estimateExposure({ ...madridWinter, durationMinutes: 10 });
		expect(five.noMeaningfulSynthesis).toBe(false);
		expect(ten.noMeaningfulSynthesis).toBe(false);
		expect(five.shadowLongerThanHeight).toBe(true);
		expect(ten.shadowLongerThanHeight).toBe(true);
		expect(centre(ten)).toBeGreaterThan(centre(five));
	});
});

describe('estimateExposure — posture decides which skin burns first', () => {
	const shirtless = {
		face: 1,
		chest: 1,
		abdomen: 1,
		upperBack: 1,
		lowerBack: 1,
		upperArmsFront: 1,
		upperArmsBack: 1
	};
	const beach: ExposureInput = { ...madridSummer, skin: shirtless, durationMinutes: 30 };

	it('lying face up burns sooner than moving around, and on the front', () => {
		const lying = estimateExposure({ ...beach, posture: 'lyingBack' });
		const moving = estimateExposure({ ...beach, posture: 'moving' });
		expect(lying.minutesToBurn!).toBeLessThan(moving.minutesToBurn!);
		expect(PATCHES[lying.firstToBurn!].view).toBe('front');
	});

	it('lying face down burns the back first', () => {
		const r = estimateExposure({ ...beach, posture: 'lyingFront' });
		expect(PATCHES[r.firstToBurn!].view).toBe('back');
	});

	it('standing with the back to the sun burns the back before the chest', () => {
		const r = estimateExposure({
			...beach,
			posture: 'standing',
			facing: 'away',
			start: new Date('2026-06-21T16:00Z')
		});
		expect(r.patchMed.upperBack).toBeGreaterThan(r.patchMed.chest);
	});

	it('a bald head burns before anything else at midday', () => {
		const r = estimateExposure({ ...beach, skin: { ...shirtless, scalp: 1 } });
		expect(r.firstToBurn).toBe('scalp');
	});

	it('hair lets a sliver of UV through, but the scalp does not count as burning', () => {
		const r = estimateExposure({ ...beach, skin: { ...shirtless, scalp: 0.05 } });
		expect(r.firstToBurn).not.toBe('scalp');
	});

	it('covered patches still report their UV, so the figure can show it', () => {
		const r = estimateExposure(beach);
		expect(r.patchMed.thighsFront).toBeGreaterThan(0);
		expect(r.firstToBurn).not.toBe('thighsFront');
	});
});

describe('estimateExposure — clouds that change during the session', () => {
	const start = madridSummer.start.getTime();
	/** Clear for the first hour, then letting through only `after` of the clear-sky UV. */
	const clearThen = (after: number) => (t: Date) => (t.getTime() < start + 60 * 60_000 ? 1 : after);
	const twoHours = { ...madridSummer, durationMinutes: 120 };

	it('a constant function gives exactly what the plain number gives', () => {
		expect(estimateExposure({ ...twoHours, cloudFactor: () => 0.4 })).toEqual(
			estimateExposure({ ...twoHours, cloudFactor: 0.4 })
		);
	});

	it('a clear hour then an overcast one falls between all clear and all overcast', () => {
		const clear = centre(estimateExposure(twoHours));
		const overcast = centre(estimateExposure({ ...twoHours, cloudFactor: 0.1 }));
		const mixed = centre(estimateExposure({ ...twoHours, cloudFactor: clearThen(0.1) }));
		expect(mixed).toBeLessThan(clear);
		expect(mixed).toBeGreaterThan(overcast);
	});

	it('only the clouds inside the session count for the vitamin D', () => {
		const short = { ...madridSummer, durationMinutes: 30 };
		expect(estimateExposure({ ...short, cloudFactor: clearThen(0) }).iuLow).toBe(
			estimateExposure(short).iuLow
		);
	});

	it('the time to burn follows the clouds after the session ends too', () => {
		const clearBurn = estimateExposure(madridSummer).minutesToBurn!;
		expect(clearBurn).toBeGreaterThan(15);
		// Clear during the 15 minutes, no UV at all after: the skin never gets there.
		const cutOff = (t: Date) => (t.getTime() < start + 15 * 60_000 ? 1 : 0);
		expect(estimateExposure({ ...madridSummer, cloudFactor: cutOff }).minutesToBurn).toBeNull();
	});

	it('the peak UV is the one after clouds', () => {
		const clear = estimateExposure(madridSummer).peakUvIndex;
		expect(estimateExposure({ ...madridSummer, cloudFactor: 0.5 }).peakUvIndex).toBeCloseTo(
			clear / 2,
			5
		);
	});
});
