import { PATCH_IDS } from '#lib/vitd-core/body.js';
import type { Facing, PatchId, Posture, SkinExposure } from '#lib/vitd-core/types.js';

/**
 * Step 1 of the dummy: clothing pieces, and how much of each skin patch they cover (0–1).
 * Partial values are pieces that leave part of a patch bare (T-shirt sleeves end halfway down
 * the upper arm) or shade it (a brim keeps much of the direct sun off the face).
 * Brim and coverage shares are APPROXIMATE, chosen from typical garment cuts.
 */

export const CLOTHING = {
	hair: {
		full: { scalp: 0.95 },
		none: {}
	},
	hat: {
		none: {},
		cap: { scalp: 1, face: 0.3 },
		wide: { scalp: 1, face: 0.6, neckFront: 0.3, neckBack: 0.6 }
	},
	top: {
		none: {},
		bikini: { chest: 0.5, upperBack: 0.15 },
		tank: { chest: 1, abdomen: 1, upperBack: 0.85, lowerBack: 1 },
		tshirt: {
			chest: 1,
			abdomen: 1,
			upperBack: 1,
			lowerBack: 1,
			upperArmsFront: 0.6,
			upperArmsBack: 0.6
		},
		longSleeves: {
			chest: 1,
			abdomen: 1,
			upperBack: 1,
			lowerBack: 1,
			upperArmsFront: 1,
			upperArmsBack: 1,
			forearmsFront: 0.9,
			forearmsBack: 0.9
		}
	},
	// Bottoms sit at the hips: they cover the bum, not the lower back above it.
	bottom: {
		none: {},
		// Trunks cover the whole bum; briefs and bikini bottoms leave some of it bare.
		swimwear: { groin: 1, buttocks: 0.9 },
		shorts: { groin: 1, buttocks: 1, thighsFront: 0.6, thighsBack: 0.6 },
		knee: { groin: 1, buttocks: 1, thighsFront: 1, thighsBack: 1 },
		trousers: {
			groin: 1,
			buttocks: 1,
			thighsFront: 1,
			thighsBack: 1,
			lowerLegsFront: 0.95,
			lowerLegsBack: 0.95
		}
	},
	feet: {
		barefoot: {},
		sandals: { soles: 1, feetTop: 0.3 },
		shoes: { soles: 1, feetTop: 1 }
	}
} as const satisfies Record<string, Record<string, Partial<Record<PatchId, number>>>>;

export type Piece = keyof typeof CLOTHING;
export type Outfit = { [P in Piece]: keyof (typeof CLOTHING)[P] };

export const PIECES = Object.keys(CLOTHING) as Piece[];

export function optionsOf<P extends Piece>(piece: P): Outfit[P][] {
	return Object.keys(CLOTHING[piece]) as Outfit[P][];
}

/**
 * Body parts the user covered or uncovered by hand on the figure: 0 = covered, 1 = bare.
 * They win over the outfit until a clothing piece that touches that part changes.
 */
export type SkinOverrides = Partial<Record<PatchId, Coverage>>;

/** Bare share of a tapped part: bare, half covered (like a T-shirt sleeve) or covered. */
export type Coverage = 0 | 0.5 | 1;

/** The same body part on the other side, for covering front and back together. */
const COUNTERPART: Partial<Record<PatchId, PatchId>> = {
	neckFront: 'neckBack',
	upperArmsFront: 'upperArmsBack',
	forearmsFront: 'forearmsBack',
	handsFront: 'handsBack',
	chest: 'upperBack',
	abdomen: 'lowerBack',
	groin: 'buttocks',
	thighsFront: 'thighsBack',
	lowerLegsFront: 'lowerLegsBack',
	feetTop: 'soles'
};
for (const [a, b] of Object.entries(COUNTERPART)) COUNTERPART[b] = a as PatchId;

export const counterpart = (id: PatchId): PatchId | undefined => COUNTERPART[id];

/** What one more tap does: bare → half covered → covered → bare. */
export function nextCoverage(bareShare: number): Coverage {
	if (bareShare >= 0.75) return 0.5;
	if (bareShare >= 0.25) return 0;
	return 1;
}

/** Patches a piece can cover, in any of its options. */
export function patchesOf(piece: Piece): Set<PatchId> {
	const result = new Set<PatchId>();
	for (const coverage of Object.values(CLOTHING[piece]))
		for (const patch of Object.keys(coverage) as PatchId[]) result.add(patch);
	return result;
}

/**
 * Uncovered share of every patch for an outfit. Where pieces overlap, the most covering one wins;
 * hand-made overrides win over both.
 */
export function skinFor(outfit: Outfit, overrides: SkinOverrides = {}): Required<SkinExposure> {
	const covered = {} as Record<PatchId, number>;
	for (const piece of PIECES) {
		const coverage: Partial<Record<PatchId, number>> = CLOTHING[piece][outfit[piece] as never];
		for (const [patch, share] of Object.entries(coverage) as [PatchId, number][]) {
			covered[patch] = Math.max(covered[patch] ?? 0, share);
		}
	}
	const skin = {} as Record<PatchId, number>;
	for (const patch of PATCH_IDS) skin[patch] = overrides[patch] ?? 1 - (covered[patch] ?? 0);
	return skin;
}

/** Step 2 of the dummy: how the body is placed relative to the sun. */
export interface Pose {
	posture: Posture;
	facing: Facing;
}

/** A complete, nameable dummy: what you wear and how you're placed. */
export interface Setup {
	outfit: Outfit;
	pose: Pose;
	/** Parts covered or uncovered by tapping the figure. */
	overrides?: SkinOverrides;
}

export interface SavedSetup extends Setup {
	id: string;
	/** User-given name; built-in setups have none and are labelled by id. */
	name?: string;
}

/** Ready-made setups. Their names are localized in the UI by id. */
export const STARTER_SETUPS: readonly SavedSetup[] = [
	{
		id: 'walk',
		outfit: { hair: 'full', hat: 'none', top: 'tshirt', bottom: 'shorts', feet: 'sandals' },
		pose: { posture: 'moving', facing: 'sun' }
	},
	{
		id: 'beach',
		outfit: { hair: 'full', hat: 'none', top: 'none', bottom: 'swimwear', feet: 'barefoot' },
		pose: { posture: 'lyingBack', facing: 'sun' }
	},
	{
		id: 'terrace',
		outfit: { hair: 'full', hat: 'none', top: 'longSleeves', bottom: 'trousers', feet: 'shoes' },
		pose: { posture: 'sitting', facing: 'sun' }
	},
	{
		id: 'run',
		outfit: { hair: 'full', hat: 'cap', top: 'tank', bottom: 'shorts', feet: 'shoes' },
		pose: { posture: 'moving', facing: 'sun' }
	},
	{
		id: 'hike',
		outfit: { hair: 'full', hat: 'wide', top: 'tshirt', bottom: 'trousers', feet: 'shoes' },
		pose: { posture: 'moving', facing: 'sun' }
	}
];

const sameOverrides = (a: SkinOverrides = {}, b: SkinOverrides = {}) =>
	PATCH_IDS.every((id) => a[id] === b[id]);

/** The starter setups for a person: on the beach, women get a bikini top. */
export function startersFor(sex: 'female' | 'male' | null): SavedSetup[] {
	return STARTER_SETUPS.map((s) =>
		s.id === 'beach' && sex === 'female' ? { ...s, outfit: { ...s.outfit, top: 'bikini' } } : s
	);
}

export const sameSetup = (a: Setup, b: Setup) =>
	PIECES.every((p) => a.outfit[p] === b.outfit[p]) &&
	sameOverrides(a.overrides, b.overrides) &&
	a.pose.posture === b.pose.posture &&
	(!postureHasFacing(a.pose.posture) || a.pose.facing === b.pose.facing);

/** Only standing and sitting hold a direction; moving and lying average over all of them. */
export const postureHasFacing = (posture: Posture) =>
	posture === 'standing' || posture === 'sitting';

export const POSTURES: Posture[] = ['moving', 'standing', 'sitting', 'lyingBack', 'lyingFront'];
export const FACINGS: Facing[] = ['sun', 'side', 'away'];

export function isOutfit(v: unknown): v is Outfit {
	if (typeof v !== 'object' || v === null) return false;
	const o = v as Record<string, unknown>;
	return PIECES.every((p) => typeof o[p] === 'string' && o[p] in CLOTHING[p]);
}

/** Valid overrides only; anything else is dropped. */
export function parseOverrides(v: unknown): SkinOverrides {
	const result: SkinOverrides = {};
	if (typeof v !== 'object' || v === null) return result;
	for (const [id, value] of Object.entries(v as Record<string, unknown>))
		if ((PATCH_IDS as string[]).includes(id) && (value === 0 || value === 0.5 || value === 1))
			result[id as PatchId] = value;
	return result;
}

export function isPose(v: unknown): v is Pose {
	if (typeof v !== 'object' || v === null) return false;
	const o = v as Record<string, unknown>;
	return POSTURES.includes(o.posture as Posture) && FACINGS.includes(o.facing as Facing);
}
