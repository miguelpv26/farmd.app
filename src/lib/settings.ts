import {
	isOutfit,
	isPose,
	parseOverrides,
	STARTER_SETUPS,
	type SavedSetup,
	type Setup
} from '#lib/outfit.js';
import type { Place } from '#lib/services/geocoding.js';
import { isSkyChoice, type SkyChoice } from '#lib/sky.js';
import { isValidTimeZone } from '#lib/time.js';
import { SURFACE_ALBEDO } from '#lib/vitd-core/uv.js';
import type { Phototype, Surface } from '#lib/vitd-core/types.js';

/** Everything the calculator remembers between visits, kept only in this browser's localStorage. */
/** Longest session, in minutes: a whole day (the calculator also ends it by midnight). */
export const MAX_DURATION = 24 * 60;

export interface Settings {
	place: Place;
	phototype: Phototype;
	/** Optional; only changes the figure's shape and the beach setup's top. */
	sex: Sex | null;
	age: number;
	/** 0 = no sunscreen. */
	spf: number;
	/** The dummy: outfit (step 1) and pose (step 2). */
	setup: Setup;
	/** Setups the user saved under a name. */
	savedSetups: SavedSetup[];
	surface: Surface;
	altitude: number;
	/** The forecast, or a sky picked by hand. */
	sky: SkyChoice;
	duration: number;
}

export type Sex = 'female' | 'male';
export const SEXES: Sex[] = ['female', 'male'];

export const SPF_OPTIONS = [0, 15, 30, 50] as const;
export const MAX_SAVED_SETUPS = 12;
export const MAX_SETUP_NAME = 40;

const cloneSetup = (s: Setup): Setup => ({
	outfit: { ...s.outfit },
	pose: { ...s.pose },
	overrides: { ...s.overrides }
});

export const DEFAULT_SETTINGS: Settings = {
	place: {
		name: 'Madrid',
		detail: 'Spain',
		latitude: 40.4168,
		longitude: -3.7038,
		timezone: 'Europe/Madrid',
		elevation: 657
	},
	phototype: 2,
	sex: null,
	age: 25,
	spf: 0,
	setup: cloneSetup(STARTER_SETUPS[0]!),
	savedSetups: [],
	surface: 'grass',
	altitude: 657,
	sky: 'forecast',
	duration: 15
};

/** v2: the body-part checklist became the outfit + pose dummy. v1 settings are read, minus the checklist. */
const STORAGE_KEY = 'farmd:settings:v2';
const OLD_STORAGE_KEY = 'farmd:settings:v1';

const isNumberIn = (v: unknown, min: number, max: number): v is number =>
	typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

function parsePlace(v: unknown): Place | undefined {
	if (typeof v !== 'object' || v === null) return undefined;
	const p = v as Record<string, unknown>;
	if (!isNumberIn(p.latitude, -90, 90) || !isNumberIn(p.longitude, -180, 180)) return undefined;
	if (typeof p.timezone !== 'string' || !isValidTimeZone(p.timezone)) return undefined;
	return {
		name: typeof p.name === 'string' ? p.name : null,
		detail: typeof p.detail === 'string' ? p.detail : undefined,
		latitude: p.latitude,
		longitude: p.longitude,
		timezone: p.timezone,
		elevation: isNumberIn(p.elevation, -500, 9000) ? p.elevation : undefined,
		fromDevice: p.fromDevice === true ? true : undefined
	};
}

function parseSetup(v: unknown): Setup | undefined {
	if (typeof v !== 'object' || v === null) return undefined;
	const s = v as Record<string, unknown>;
	// "Thinning" hair was removed; read it as hair.
	const outfit =
		typeof s.outfit === 'object' &&
		s.outfit !== null &&
		(s.outfit as { hair?: unknown }).hair === 'thin'
			? { ...s.outfit, hair: 'full' }
			: s.outfit;
	if (!isOutfit(outfit) || !isPose(s.pose)) return undefined;
	return cloneSetup({ outfit, pose: s.pose, overrides: parseOverrides(s.overrides) });
}

function parseSavedSetups(v: unknown): SavedSetup[] {
	if (!Array.isArray(v)) return [];
	const result: SavedSetup[] = [];
	for (const item of v) {
		const setup = parseSetup(item);
		const { id, name } = (item ?? {}) as Record<string, unknown>;
		if (!setup || typeof id !== 'string' || typeof name !== 'string' || !name.trim()) continue;
		result.push({ ...setup, id, name: name.trim().slice(0, MAX_SETUP_NAME) });
	}
	return result.slice(0, MAX_SAVED_SETUPS);
}

/** Saved settings merged over the defaults; anything missing or invalid falls back to its default. */
export function parseSettings(raw: string | null): Settings {
	const d = DEFAULT_SETTINGS;
	let data: Record<string, unknown> = {};
	try {
		const parsed: unknown = raw ? JSON.parse(raw) : {};
		if (typeof parsed === 'object' && parsed !== null) data = parsed as Record<string, unknown>;
	} catch {
		/* corrupt storage: use defaults */
	}

	return {
		place: parsePlace(data.place) ?? d.place,
		phototype:
			isNumberIn(data.phototype, 1, 6) && Number.isInteger(data.phototype)
				? (data.phototype as Phototype)
				: d.phototype,
		sex: SEXES.includes(data.sex as Sex) ? (data.sex as Sex) : null,
		age: isNumberIn(data.age, 1, 120) ? data.age : d.age,
		spf: (SPF_OPTIONS as readonly unknown[]).includes(data.spf) ? (data.spf as number) : d.spf,
		setup: parseSetup(data.setup) ?? cloneSetup(d.setup),
		savedSetups: parseSavedSetups(data.savedSetups),
		surface:
			typeof data.surface === 'string' && data.surface in SURFACE_ALBEDO
				? (data.surface as Surface)
				: d.surface,
		altitude: isNumberIn(data.altitude, -500, 9000) ? data.altitude : d.altitude,
		sky: isSkyChoice(data.sky) ? data.sky : d.sky,
		duration: isNumberIn(data.duration, 1, MAX_DURATION) ? data.duration : d.duration
	};
}

export function loadSettings(): Settings {
	try {
		const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(OLD_STORAGE_KEY);
		return parseSettings(raw);
	} catch {
		return parseSettings(null); // storage blocked (private mode, policy)
	}
}

export function saveSettings(settings: Settings): void {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
		localStorage.removeItem(OLD_STORAGE_KEY);
	} catch {
		/* storage full or blocked: the calculator still works, it just won't remember */
	}
}
