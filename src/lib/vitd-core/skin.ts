import type { Phototype } from './types';

/**
 * Minimal erythemal dose by Fitzpatrick phototype, in J/m² of erythemally weighted UV
 * (typical values: 2–10 SED; 1 SED = 100 J/m²). Real MEDs vary widely within each type.
 */
export const MED_BY_PHOTOTYPE: Record<Phototype, number> = {
	1: 200,
	2: 250,
	3: 350,
	4: 450,
	5: 600,
	6: 1000
};

/**
 * Relative capacity of the skin to make vitamin D by age. 7-dehydrocholesterol in the
 * epidermis falls with age (MacLaughlin & Holick 1985): modelled as full capacity up to
 * 20 years, falling linearly to half at 70, and floored at 0.4.
 */
export function ageFactor(age: number): number {
	if (age <= 20) return 1;
	return Math.max(0.4, 1 - (0.5 * (age - 20)) / 50);
}

/**
 * Fraction of UV that passes through sunscreen as people really apply it.
 * Labels assume 2 mg/cm²; people apply about 0.5–1 mg/cm², and protection falls roughly
 * exponentially with thickness (Faurschou & Wulf 2007): effective SPF ≈ SPF^(applied / 2).
 */
export function sunscreenTransmission(spf: number | undefined, mgPerCm2 = 0.75): number {
	if (spf === undefined || spf <= 1) return 1;
	return 1 / spf ** (mgPerCm2 / 2);
}
