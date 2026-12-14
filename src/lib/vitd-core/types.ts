/** Fitzpatrick skin phototype. */
export type Phototype = 1 | 2 | 3 | 4 | 5 | 6;

/** Ground under and around the person, which reflects part of the UV back onto the body. */
export type Surface = 'grass' | 'soil' | 'concrete' | 'sand' | 'water' | 'snow';

/**
 * Skin patches: body regions split by the way they face, because the side facing the sun
 * gets far more UV than the side facing away. Left and right are combined.
 */
export type PatchId =
	| 'face'
	| 'scalp'
	| 'neckFront'
	| 'neckBack'
	| 'upperArmsFront'
	| 'upperArmsBack'
	| 'forearmsFront'
	| 'forearmsBack'
	| 'handsFront'
	| 'handsBack'
	| 'chest'
	| 'abdomen'
	| 'upperBack'
	| 'lowerBack'
	| 'groin'
	| 'buttocks'
	| 'thighsFront'
	| 'thighsBack'
	| 'lowerLegsFront'
	| 'lowerLegsBack'
	| 'feetTop'
	| 'soles';

/**
 * How the body is placed. "moving" is an upright person turning in every direction over the
 * session (walking, playing); the others hold one position.
 */
export type Posture = 'moving' | 'standing' | 'sitting' | 'lyingBack' | 'lyingFront';

/** Which way the front of the body points, for standing and sitting. */
export type Facing = 'sun' | 'away' | 'side';

/** Uncovered share of each patch, 0–1. Missing patches are covered. */
export type SkinExposure = Partial<Record<PatchId, number>>;

export interface ExposureInput {
	/** Latitude in degrees, north positive. */
	latitude: number;
	/** Longitude in degrees, east positive. */
	longitude: number;
	/** Start of the sun session (an absolute instant). */
	start: Date;
	/** Length of the session in minutes. */
	durationMinutes: number;
	phototype: Phototype;
	/** Age in years. Older skin makes less vitamin D. Default 30. */
	age?: number;
	/** Uncovered share of each skin patch. */
	skin: SkinExposure;
	/** Default 'moving'. */
	posture?: Posture;
	/** Default 'sun'. Ignored for 'moving' and lying postures. */
	facing?: Facing;
	/** Default 'grass'. */
	surface?: Surface;
	/** Altitude above sea level in metres. Default 0. */
	altitudeMeters?: number;
	/** Total ozone column in Dobson units. Default 300 (until the climatology is bundled). */
	ozoneDU?: number;
	/** SPF of sunscreen on the exposed skin. Omit or 1 for none. */
	spf?: number;
	/**
	 * Cloud modification factor, 0–1: all-sky UV ÷ clear-sky UV. One value for the whole
	 * session, or one per instant (an hourly forecast). From Open-Meteo it is
	 * `uv_index / uv_index_clear_sky`. Default 1 (clear sky).
	 */
	cloudFactor?: number | ((instant: Date) => number);
}

export interface ExposureResult {
	/** Lower end of the estimated vitamin D3 range, in IU. */
	iuLow: number;
	/** Upper end of the estimated vitamin D3 range, in IU. */
	iuHigh: number;
	/** Minutes until the most exposed uncovered skin reaches 1 MED (sunburn); null if not within 8 hours or no skin is uncovered. */
	minutesToBurn: number | null;
	/** The patch that would burn first; null when nothing burns within 8 hours. */
	firstToBurn: PatchId | null;
	/** True when the session makes essentially no vitamin D (night, sun at the horizon, no skin). */
	noMeaningfulSynthesis: boolean;
	/** True when the sun stays below 45° the whole session (your shadow is longer than you are): synthesis is slow. */
	shadowLongerThanHeight: boolean;
	/** Highest sun elevation during the session, in degrees. */
	maxSunElevation: number;
	/** Highest UV index during the session, after clouds (horizontal, before body geometry). */
	peakUvIndex: number;
	/** Session sunburn dose as a fraction of MED, at the most exposed point of each patch (uncovered or not). */
	patchMed: Record<PatchId, number>;
	/** The highest of those among uncovered patches. */
	medFraction: number;
	/** Fraction of the body surface uncovered, 0–1. */
	exposedFraction: number;
}
