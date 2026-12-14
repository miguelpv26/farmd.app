import { m } from '#lib/paraglide/messages.js';
import type { Outfit, Piece } from '#lib/outfit.js';
import type { Sex } from '#lib/settings.js';
import type { SkyKind } from '#lib/sky.js';
import type { Facing, PatchId, Phototype, Posture, Surface } from '#lib/vitd-core/types.js';

/** Localized labels for the model's enums, as functions so they follow the current locale. */

type Label = () => string;

export const patchLabel: Record<PatchId, Label> = {
	face: m.patch_face,
	scalp: m.patch_scalp,
	neckFront: m.patch_neckFront,
	neckBack: m.patch_neckBack,
	upperArmsFront: m.patch_upperArmsFront,
	upperArmsBack: m.patch_upperArmsBack,
	forearmsFront: m.patch_forearmsFront,
	forearmsBack: m.patch_forearmsBack,
	handsFront: m.patch_handsFront,
	handsBack: m.patch_handsBack,
	chest: m.patch_chest,
	abdomen: m.patch_abdomen,
	upperBack: m.patch_upperBack,
	lowerBack: m.patch_lowerBack,
	groin: m.patch_groin,
	buttocks: m.patch_buttocks,
	thighsFront: m.patch_thighsFront,
	thighsBack: m.patch_thighsBack,
	lowerLegsFront: m.patch_lowerLegsFront,
	lowerLegsBack: m.patch_lowerLegsBack,
	feetTop: m.patch_feetTop,
	soles: m.patch_soles
};

export const surfaceLabel: Record<Surface, Label> = {
	grass: m.surface_grass,
	soil: m.surface_soil,
	concrete: m.surface_concrete,
	water: m.surface_water,
	sand: m.surface_sand,
	snow: m.surface_snow
};

export const phototypeLabel: Record<Phototype, Label> = {
	1: m.calc_phototype_1,
	2: m.calc_phototype_2,
	3: m.calc_phototype_3,
	4: m.calc_phototype_4,
	5: m.calc_phototype_5,
	6: m.calc_phototype_6
};

export const pieceLabel: Record<Piece, Label> = {
	hair: m.piece_hair,
	hat: m.piece_hat,
	top: m.piece_top,
	bottom: m.piece_bottom,
	feet: m.piece_feet
};

export const optionLabel: { [P in Piece]: Record<Outfit[P], Label> } = {
	hair: { full: m.hair_full, none: m.hair_none },
	hat: { none: m.hat_none, cap: m.hat_cap, wide: m.hat_wide },
	top: {
		none: m.top_none,
		bikini: m.top_bikini,
		tank: m.top_tank,
		tshirt: m.top_tshirt,
		longSleeves: m.top_longSleeves
	},
	bottom: {
		none: m.bottom_none,
		swimwear: m.bottom_swimwear,
		shorts: m.bottom_shorts,
		knee: m.bottom_knee,
		trousers: m.bottom_trousers
	},
	feet: { barefoot: m.feet_barefoot, sandals: m.feet_sandals, shoes: m.feet_shoes }
};

export const postureLabel: Record<Posture, { name: Label; hint: Label }> = {
	moving: { name: m.posture_moving, hint: m.posture_moving_hint },
	standing: { name: m.posture_standing, hint: m.posture_standing_hint },
	sitting: { name: m.posture_sitting, hint: m.posture_sitting_hint },
	lyingBack: { name: m.posture_lyingBack, hint: m.posture_lyingBack_hint },
	lyingFront: { name: m.posture_lyingFront, hint: m.posture_lyingFront_hint }
};

export const facingLabel: Record<Facing, Label> = {
	sun: m.facing_sun,
	side: m.facing_side,
	away: m.facing_away
};

export const starterLabel: Record<string, Label> = {
	walk: m.setup_walk,
	beach: m.setup_beach,
	terrace: m.setup_terrace,
	run: m.setup_run,
	hike: m.setup_hike
};

export const skyLabel: Record<SkyKind, Label> = {
	clear: m.sky_clear,
	mostlyClear: m.sky_mostlyClear,
	partlyCloudy: m.sky_partlyCloudy,
	mostlyCloudy: m.sky_mostlyCloudy,
	overcast: m.sky_overcast,
	fog: m.sky_fog,
	drizzle: m.sky_drizzle,
	rain: m.sky_rain,
	heavyRain: m.sky_heavyRain,
	freezingRain: m.sky_freezingRain,
	showers: m.sky_showers,
	snow: m.sky_snow,
	heavySnow: m.sky_heavySnow,
	snowShowers: m.sky_snowShowers,
	thunderstorm: m.sky_thunderstorm,
	hail: m.sky_hail
};

export const sexLabel: Record<Sex, Label> = { female: m.sex_female, male: m.sex_male };

/** "Top of the head" → "top of the head", for use mid-sentence. */
export const lowerFirst = (text: string, locale: string) =>
	text.charAt(0).toLocaleLowerCase(locale) + text.slice(1);

/** A length of time as "45 min", "4 h" or "4 h 30 min". */
export function lengthLabel(minutes: number): string {
	const hours = Math.floor(minutes / 60);
	const rest = minutes % 60;
	if (!hours) return m.calc_minutes({ minutes: rest });
	return rest ? m.calc_hours_minutes({ hours, minutes: rest }) : m.calc_hours({ hours });
}
