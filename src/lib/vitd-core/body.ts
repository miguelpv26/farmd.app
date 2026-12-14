import type { Facing, PatchId, Posture } from './types';
import { diffuseFraction } from './uv';

/**
 * Body geometry: how much of the horizontal UV index reaches each skin patch,
 * given posture, which way the person faces, the sun's height and the ground.
 *
 * Each patch is a set of surface normals in a body frame (x = right, y = front, z = head).
 * Limbs, trunk and neck are cylinders, so a front patch is the front half of a cylinder,
 * sampled at six angles; the top of the head is a cap. A posture rotates the body; the person's
 * heading relative to the sun is averaged when it varies. For every normal n, the UV relative
 * to the horizontal UV index G is (isotropic sky model):
 *
 *   direct  (1 − d)/cos Z · max(0, n·s)     straight from the sun (s = direction of the sun)
 *   sky     d · (1 + n_z)/2                 the part of the sky the surface sees
 *   ground  albedo · (1 − n_z)/2            the part of the ground it sees, reflecting G
 *
 * with d the diffuse share (uv.ts). Normals pointing almost straight down (n_z < −0.7) are
 * pressed against the ground or a seat and get nothing. Limbs shading each other is ignored.
 */

type Vec = readonly [number, number, number];
type Segment = 'head' | 'neck' | 'trunk' | 'buttocks' | 'arm' | 'thigh' | 'shin' | 'foot';

export interface PatchDef {
	/**
	 * Share of total body surface, in percent: the adult rule of nines (Wallace), split front
	 * and back. The nines put the buttocks inside the back of the trunk; they get their own
	 * patch at Lund and Browder's 5%, taken from the lower back. That leaves the back of the
	 * trunk at 13%, as in Lund and Browder's chart.
	 */
	area: number;
	segment: Segment;
	/** Which view of the body it belongs to, for drawing. */
	view: 'front' | 'back';
	normals: readonly Vec[];
}

const RAD = Math.PI / 180;

/** Half of a vertical cylinder, centred on `centreDeg` (0 = front, 180 = back). */
function halfCylinder(centreDeg: number): Vec[] {
	return [-75, -45, -15, 15, 45, 75].map((offset) => {
		const a = (centreDeg + offset) * RAD;
		return [Math.sin(a), Math.cos(a), 0] as const;
	});
}

const s45 = Math.SQRT1_2;
const FRONT = halfCylinder(0);
const BACK = halfCylinder(180);
const CROWN: Vec[] = [
	[0, 0, 1],
	[s45, 0, s45],
	[-s45, 0, s45],
	[0, s45, s45],
	[0, -s45, s45]
];
const FOOT_TOP: Vec[] = [
	[0, 0.5, 0.866],
	[0.4, 0.4, 0.825],
	[-0.4, 0.4, 0.825]
];
const SOLE: Vec[] = [[0, -0.2, -0.98]];

export const PATCHES: Record<PatchId, PatchDef> = {
	face: { area: 3.5, segment: 'head', view: 'front', normals: FRONT },
	scalp: { area: 3.5, segment: 'head', view: 'back', normals: CROWN },
	neckFront: { area: 1, segment: 'neck', view: 'front', normals: FRONT },
	neckBack: { area: 1, segment: 'neck', view: 'back', normals: BACK },
	upperArmsFront: { area: 4.5, segment: 'arm', view: 'front', normals: FRONT },
	upperArmsBack: { area: 4.5, segment: 'arm', view: 'back', normals: BACK },
	forearmsFront: { area: 3.5, segment: 'arm', view: 'front', normals: FRONT },
	forearmsBack: { area: 3.5, segment: 'arm', view: 'back', normals: BACK },
	handsFront: { area: 1, segment: 'arm', view: 'front', normals: FRONT },
	handsBack: { area: 1, segment: 'arm', view: 'back', normals: BACK },
	chest: { area: 9, segment: 'trunk', view: 'front', normals: FRONT },
	abdomen: { area: 9, segment: 'trunk', view: 'front', normals: FRONT },
	upperBack: { area: 9, segment: 'trunk', view: 'back', normals: BACK },
	lowerBack: { area: 4, segment: 'trunk', view: 'back', normals: BACK },
	groin: { area: 1, segment: 'trunk', view: 'front', normals: FRONT },
	buttocks: { area: 5, segment: 'buttocks', view: 'back', normals: BACK },
	thighsFront: { area: 9, segment: 'thigh', view: 'front', normals: FRONT },
	thighsBack: { area: 9, segment: 'thigh', view: 'back', normals: BACK },
	lowerLegsFront: { area: 7, segment: 'shin', view: 'front', normals: FRONT },
	lowerLegsBack: { area: 7, segment: 'shin', view: 'back', normals: BACK },
	feetTop: { area: 2, segment: 'foot', view: 'front', normals: FOOT_TOP },
	soles: { area: 2, segment: 'foot', view: 'back', normals: SOLE }
};

export const PATCH_IDS = Object.keys(PATCHES) as PatchId[];

/** Rotation about the body's left–right axis: +90° tips the front up (lying on the back). */
function pitch([x, y, z]: Vec, degrees: number): Vec {
	const a = degrees * RAD;
	return [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
}

/** Body-frame normal → world normal before turning to face the sun, for a posture. */
function placeNormal(n: Vec, segment: Segment, posture: Posture): Vec {
	switch (posture) {
		case 'lyingBack':
			return pitch(n, 90);
		case 'lyingFront':
			return pitch(n, -90);
		case 'sitting':
			// Thighs point forward: their front faces the sky, their back rests on the seat,
			// and so does the bum.
			return segment === 'thigh' || segment === 'buttocks' ? pitch(n, 90) : n;
		default:
			return n;
	}
}

const ALL_HEADINGS = Array.from({ length: 12 }, (_, i) => i * 30);

/** Headings (degrees between the body's front and the sun's direction) to average over. */
function headings(posture: Posture, facing: Facing): number[] {
	if (posture === 'moving' || posture === 'lyingBack' || posture === 'lyingFront') {
		return ALL_HEADINGS;
	}
	return [facing === 'sun' ? 0 : facing === 'away' ? 180 : 90];
}

const GROUND_CONTACT_Z = -0.7;

/** UV on one surface normal relative to the horizontal UV index. */
function normalFactor(n: Vec, zenithDeg: number, diffuse: number, albedo: number): number {
	if (n[2] < GROUND_CONTACT_Z) return 0;
	const cosZ = Math.cos(zenithDeg * RAD);
	const sinZ = Math.sin(zenithDeg * RAD);
	const sunDot = n[1] * sinZ + n[2] * cosZ;
	const direct = cosZ > 0.01 ? ((1 - diffuse) / cosZ) * Math.max(0, sunDot) : 0;
	return direct + (diffuse * (1 + n[2])) / 2 + (albedo * (1 - n[2])) / 2;
}

export interface PatchFactors {
	/** Average over the patch: drives vitamin D, which adds up over the whole skin area. */
	mean: number;
	/** At the patch's most exposed point: drives sunburn, which starts where the UV is highest. */
	peak: number;
}

export function patchFactors(
	patch: PatchId,
	posture: Posture,
	facing: Facing,
	zenithDeg: number,
	albedo: number
): PatchFactors {
	const { normals, segment } = PATCHES[patch];
	const diffuse = diffuseFraction(zenithDeg);
	const placed = normals.map((n) => placeNormal(n, segment, posture));
	const heads = headings(posture, facing);
	let mean = 0;
	let peak = 0;
	for (const heading of heads) {
		const h = heading * RAD;
		const cosH = Math.cos(h);
		const sinH = Math.sin(h);
		let sum = 0;
		let max = 0;
		for (const [x, y, z] of placed) {
			// Turn the body about the vertical so its front is `heading` degrees away from the sun.
			const turned: Vec = [x * cosH - y * sinH, x * sinH + y * cosH, z];
			const f = normalFactor(turned, zenithDeg, diffuse, albedo);
			sum += f;
			max = Math.max(max, f);
		}
		mean += sum / placed.length;
		peak += max;
	}
	return { mean: mean / heads.length, peak: peak / heads.length };
}

/**
 * Factors precomputed for every whole degree of zenith angle and interpolated, so a session
 * can be integrated minute by minute without redoing the geometry.
 */
export function patchFactorTable(
	patch: PatchId,
	posture: Posture,
	facing: Facing,
	albedo: number
): (zenithDeg: number) => PatchFactors {
	const table = Array.from({ length: 91 }, (_, z) =>
		patchFactors(patch, posture, facing, z, albedo)
	);
	return (zenithDeg) => {
		if (zenithDeg >= 90) return { mean: 0, peak: 0 };
		const z = Math.max(0, zenithDeg);
		const i = Math.floor(z);
		const t = z - i;
		const a = table[i]!;
		const b = table[Math.min(90, i + 1)]!;
		return { mean: a.mean + (b.mean - a.mean) * t, peak: a.peak + (b.peak - a.peak) * t };
	};
}

/** Fraction of the body surface uncovered, 0–1. */
export function exposedFraction(skin: Partial<Record<PatchId, number>>): number {
	let percent = 0;
	for (const id of PATCH_IDS) percent += PATCHES[id].area * clamp01(skin[id] ?? 0);
	return Math.min(1, percent / 100);
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
