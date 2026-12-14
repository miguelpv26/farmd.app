<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { distanceKm, reverseGeocode, type Place } from '#lib/services/geocoding.js';
	import {
		cloudFactorAt,
		skyAt,
		clearSkyUvAt,
		fetchElevation,
		fetchHourlyUv,
		roundCoordinate,
		type HourlyUv
	} from '#lib/services/weather.js';
	import { skinFor } from '#lib/outfit.js';
	import {
		DEFAULT_SETTINGS,
		loadSettings,
		saveSettings,
		SEXES,
		MAX_DURATION,
		SPF_OPTIONS,
		type Settings
	} from '#lib/settings.js';
	import { deviceTimeZone, nowInZone, zonedDateTimeToInstant } from '#lib/time.js';
	import { PIN } from '#lib/pixel.js';
	import { estimateExposure } from '#lib/vitd-core/synthesis.js';
	import type { Phototype, Surface } from '#lib/vitd-core/types.js';
	import { SURFACE_ALBEDO } from '#lib/vitd-core/uv.js';
	import { ADEQUATE_INTAKE_IU, toMicrograms } from '#lib/intake.js';
	import { MANUAL_SKIES, MANUAL_SKY_KINDS } from '#lib/sky.js';
	import DummyEditor from './DummyEditor.svelte';
	import IconButton from './IconButton.svelte';
	import InfoTip from './InfoTip.svelte';
	import WeatherIcon from './WeatherIcon.svelte';
	import PlaceSearch from './PlaceSearch.svelte';
	import ShareResult from './ShareResult.svelte';
	import SunWindow from './SunWindow.svelte';
	import {
		lengthLabel,
		lowerFirst,
		patchLabel,
		phototypeLabel,
		sexLabel,
		skyLabel,
		surfaceLabel
	} from './labels';

	const PHOTOTYPES: Phototype[] = [1, 2, 3, 4, 5, 6];
	/** The swatch colours live in the stylesheet (see `.phototype[data-type]`). */
	const PHOTOTYPE_NUMERALS: Record<Phototype, string> = {
		1: 'I',
		2: 'II',
		3: 'III',
		4: 'IV',
		5: 'V',
		6: 'VI'
	};
	const SURFACES = Object.keys(SURFACE_ALBEDO) as Surface[];

	/*
	 * Phototype tooltip: one shared native popover in the top layer, so no panel can clip it.
	 * It opens on mouse hover or keyboard focus, stays open while the pointer moves onto it,
	 * and closes on Escape, scroll or resize (WCAG 1.4.13). It repeats each radio's accessible
	 * name, so it's hidden from screen readers.
	 */
	let tipType = $state<Phototype>(1);
	let tip = $state<HTMLElement>();
	let tipHideTimer: ReturnType<typeof setTimeout> | undefined;
	/** Which swatch wants the tooltip; null once it should be closed. Guards the await below. */
	let tipWanted: Phototype | null = null;
	const TIP_GAP = 10;
	const TIP_MARGIN = 8;

	async function showTip(type: Phototype, anchor: HTMLElement) {
		clearTimeout(tipHideTimer);
		tipWanted = type;
		tipType = type;
		// Let the new text render before measuring it.
		await tick();
		if (!tip || tipWanted !== type) return;
		if (!tip.matches(':popover-open')) tip.showPopover();
		const box = anchor.getBoundingClientRect();
		const { width, height } = tip.getBoundingClientRect();
		const left = Math.min(
			Math.max(TIP_MARGIN, box.left + box.width / 2 - width / 2),
			window.innerWidth - width - TIP_MARGIN
		);
		// Above the swatch, so the description underneath stays visible; below if there's no room.
		const above = box.top - TIP_GAP - height;
		tip.style.left = `${left}px`;
		tip.style.top = `${above < TIP_MARGIN ? box.bottom + TIP_GAP : above}px`;
	}

	function hideTip() {
		clearTimeout(tipHideTimer);
		tipWanted = null;
		if (tip?.matches(':popover-open')) tip.hidePopover();
	}

	/** A short delay lets the pointer cross the gap onto the tooltip without it closing. */
	function hideTipSoon() {
		clearTimeout(tipHideTimer);
		tipHideTimer = setTimeout(hideTip, 150);
	}

	function onSwatchPointerEnter(event: PointerEvent, type: Phototype) {
		// Touch has no hover: a tap selects and the description below says what it means.
		if (event.pointerType === 'touch') return;
		void showTip(type, event.currentTarget as HTMLElement);
	}

	function onSwatchFocus(event: FocusEvent, type: Phototype) {
		const input = event.currentTarget as HTMLInputElement;
		if (input.matches(':focus-visible')) void showTip(type, input.parentElement as HTMLElement);
	}

	function onTipKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && tip?.matches(':popover-open')) hideTip();
	}

	let s = $state<Settings>(structuredClone(DEFAULT_SETTINGS));
	let loaded = $state(false);
	let date = $state('');
	let time = $state('');

	onMount(() => {
		s = loadSettings();
		({ date, time } = roundedNow(s.place.timezone));
		loaded = true;
		refreshDeviceLocation();
		completeDevicePlace();
	});

	// Remember every change, on this device only.
	$effect(() => {
		const snapshot = $state.snapshot(s);
		if (untrack(() => loaded)) saveSettings(snapshot);
	});

	const locale = $derived(getLocale());
	const numberFormat = $derived(new Intl.NumberFormat(locale));
	const percentFormat = $derived(
		new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
	);
	// --- Date and time: always day/month/year and 24-hour, whatever the browser's locale ---

	const pad = (n: number) => String(n).padStart(2, '0');
	const HOURS = Array.from({ length: 24 }, (_, i) => i);
	const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
	const thisYear = new Date().getFullYear();
	const YEARS = [thisYear - 1, thisYear, thisYear + 1];
	const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

	/** Current local time of the place, rounded down to the 5-minute steps of the selector. */
	function roundedNow(timeZone: string) {
		const now = nowInZone(timeZone);
		const [h = 0, mi = 0] = now.time.split(':').map(Number);
		return { date: now.date, time: `${pad(h)}:${pad(Math.floor(mi / 5) * 5)}` };
	}

	const year = $derived(Number(date.slice(0, 4)));
	const month = $derived(Number(date.slice(5, 7)));
	const day = $derived(Number(date.slice(8, 10)));
	const hour = $derived(Number(time.slice(0, 2)));
	const minute = $derived(Number(time.slice(3, 5)));

	function setDate(y: number, mo: number, d: number) {
		date = `${y}-${pad(mo)}-${pad(Math.min(d, daysIn(y, mo)))}`;
	}

	const monthNames = $derived(
		Array.from({ length: 12 }, (_, i) =>
			new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(
				Date.UTC(2000, i, 1)
			)
		)
	);
	// English pages use British order ("8 December 2026"), never month-first.
	const dateFormat = $derived(
		new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
			day: 'numeric',
			month: 'long',
			year: 'numeric',
			timeZone: 'UTC'
		})
	);
	const dateLabel = $derived(date ? dateFormat.format(Date.UTC(year, month - 1, day)) : '');

	const number = (v: unknown, fallback: number) =>
		typeof v === 'number' && Number.isFinite(v) ? v : fallback;

	// --- Place -----------------------------------------------------------------

	/** The search, location and coordinates controls show only while changing the place. */
	let changingPlace = $state(false);

	function selectPlace(place: Place) {
		s.place = place;
		changingPlace = false;
		if (place.elevation !== undefined) s.altitude = Math.round(place.elevation);
	}

	let locating = $state(false);
	let locationError = $state(false);

	const devicePlace = (position: GeolocationPosition): Place => ({
		name: null,
		fromDevice: true,
		latitude: position.coords.latitude,
		longitude: position.coords.longitude,
		// Your own position is (almost always) in your device's time zone.
		timezone: deviceTimeZone(),
		elevation: measuredAltitude(position.coords)
	});

	/**
	 * The device's height, only when it really measured one (a GPS fix): that comes with its
	 * accuracy. Some location services fill in 0 m without one, as Windows can for a position from
	 * Wi-Fi; trusting it would put the UV at sea level. The GPS height is above the WGS84
	 * ellipsoid, within some tens of metres of sea level: well under 1% of UV. Without a measured
	 * height, completeDevicePlace looks up the ground's.
	 */
	const measuredAltitude = (coords: GeolocationCoordinates): number | undefined =>
		coords.altitude !== null &&
		coords.altitudeAccuracy !== null &&
		coords.altitudeAccuracy > 0 &&
		coords.altitudeAccuracy <= 100
			? coords.altitude
			: undefined;

	/** Use, or update, my location: always a fresh position, never one the browser kept. */
	function useMyLocation() {
		if (!('geolocation' in navigator)) {
			locationError = true;
			return;
		}
		locating = true;
		locationError = false;
		navigator.geolocation.getCurrentPosition(
			(position) => {
				locating = false;
				selectPlace(devicePlace(position));
				completeDevicePlace();
			},
			() => {
				locating = false;
				locationError = true;
			},
			{ maximumAge: 0, timeout: 15_000 }
		);
	}

	/** Moves smaller than this are GPS jitter, not a new place. */
	const MOVED_KM = 1;

	/**
	 * "Your location" means where you are now. When the saved place came from this device and the
	 * browser already lets the site know where it is, look again, without asking anything, and
	 * follow if you've moved. Never prompts: without that permission, nothing happens.
	 */
	async function refreshDeviceLocation() {
		if (!s.place.fromDevice || !('geolocation' in navigator) || !navigator.permissions) return;
		try {
			const permission = await navigator.permissions.query({ name: 'geolocation' });
			if (permission.state !== 'granted') return;
		} catch {
			return;
		}
		navigator.geolocation.getCurrentPosition(
			(position) => {
				// Picked another place in the meantime: that choice wins.
				if (!s.place.fromDevice) return;
				const here = devicePlace(position);
				if (distanceKm(s.place, here) < MOVED_KM) return;
				s.place = here;
				if (here.elevation !== undefined) s.altitude = Math.round(here.elevation);
				completeDevicePlace();
			},
			() => {},
			{ maximumAge: 60_000, timeout: 15_000 }
		);
	}

	/**
	 * Fills in what the device didn't give for your own location: its name ("Catamarruch"), and its
	 * ground height when the position came without an altitude (most computers, and phones placed
	 * by Wi-Fi), so the altitude isn't left at the previous place's. Each is looked up once and
	 * saved with the place. Until it comes, or if it never does (offline), the coordinates stand in
	 * for the name and the altitude stays as it was.
	 */
	function completeDevicePlace() {
		const place = s.place;
		if (!place.fromDevice) return;
		// Picked another place, or moved, while an answer was on its way: it names nothing now.
		const stillHere = () =>
			s.place.fromDevice &&
			s.place.latitude === place.latitude &&
			s.place.longitude === place.longitude;
		if (!place.name)
			reverseGeocode(place.latitude, place.longitude, locale)
				.then((found) => {
					if (found && stillHere())
						s.place = { ...s.place, name: found.name, detail: found.detail };
				})
				.catch(console.warn);
		if (place.elevation === undefined)
			fetchElevation(place.latitude, place.longitude)
				.then((elevation) => {
					if (elevation === null || !stillHere()) return;
					s.place = { ...s.place, elevation };
					s.altitude = Math.round(elevation);
				})
				.catch(console.warn);
	}

	/** Opening Change fills Coordinates with the place in use, to read, copy or adjust. */
	function openPlacePicker() {
		latitudeInput = Math.round(s.place.latitude * 1e4) / 1e4;
		longitudeInput = Math.round(s.place.longitude * 1e4) / 1e4;
		changingPlace = true;
	}

	let latitudeInput = $state<number | null>(null);
	let longitudeInput = $state<number | null>(null);
	const coordinatesValid = $derived(
		latitudeInput !== null &&
			longitudeInput !== null &&
			Math.abs(latitudeInput) <= 90 &&
			Math.abs(longitudeInput) <= 180
	);

	async function applyCoordinates(event: SubmitEvent) {
		event.preventDefault();
		if (!coordinatesValid) return;
		const latitude = latitudeInput!;
		const longitude = longitudeInput!;
		let timezone = deviceTimeZone();
		let elevation: number | undefined;
		try {
			// The forecast tells us the time zone and elevation of typed coordinates.
			const data = await fetchHourlyUv(latitude, longitude);
			timezone = data.timezone; // already checked by parseForecast
			elevation = data.elevation;
			forecast = { key: keyFor(latitude, longitude), data };
		} catch (error) {
			console.warn(error);
		}
		selectPlace({
			name: `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
			latitude,
			longitude,
			timezone,
			elevation
		});
	}

	const coordinateFormat = $derived(
		new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
	);
	/** "38.70° N, 0.47° W": shown while your own location has no name. */
	const coordinates = $derived(
		`${coordinateFormat.format(Math.abs(s.place.latitude))}° ${s.place.latitude >= 0 ? m.calc_north() : m.calc_south()}, ` +
			`${coordinateFormat.format(Math.abs(s.place.longitude))}° ${s.place.longitude >= 0 ? m.calc_east() : m.calc_west()}`
	);
	/** The place as one line, for the result's heading: its name, or your location's coordinates. */
	const placeName = $derived(s.place.name ?? `${m.calc_place_current()} (${coordinates})`);
	const zoneName = $derived(s.place.timezone.replaceAll('_', ' '));

	// --- Forecast (only fetched when the user asks for it) ---------------------

	const keyFor = (lat: number, lon: number) => `${roundCoordinate(lat)},${roundCoordinate(lon)}`;
	const placeKey = $derived(keyFor(s.place.latitude, s.place.longitude));

	let forecast = $state<{ key: string; data: HourlyUv } | null>(null);
	let forecastStatus = $state<'idle' | 'loading' | 'error'>('idle');

	$effect(() => {
		if (s.sky !== 'forecast') return;
		const key = placeKey;
		if (untrack(() => forecast?.key) === key) return;
		// Untracked: only a move to another rounded point (placeKey) should fetch again, not the
		// place gaining its name or ground height a moment later, which cancelled the request.
		const { latitude, longitude } = untrack(() => s.place);
		const controller = new AbortController();
		forecastStatus = 'loading';
		fetchHourlyUv(latitude, longitude, controller.signal)
			.then((data) => {
				forecast = { key, data };
				forecastStatus = 'idle';
			})
			.catch((error: unknown) => {
				if (!controller.signal.aborted) {
					console.warn(error);
					forecastStatus = 'error';
				}
			});
		return () => controller.abort();
	});

	const forecastFactor = $derived(
		s.sky === 'forecast' && forecast?.key === placeKey && date && time
			? cloudFactorAt(forecast.data, date, time)
			: null
	);

	const forecastSky = $derived(
		s.sky === 'forecast' && forecast?.key === placeKey && date && time
			? skyAt(forecast.data, date, time)
			: null
	);

	/**
	 * Whether that forecast hour has any UV to speak of. At night (or with the sun just at the
	 * horizon) "the clouds let through X %" means nothing, so the sentence changes.
	 */
	const forecastUv = $derived.by(() => {
		if (s.sky !== 'forecast' || forecast?.key !== placeKey || !date || !time) return null;
		const clear = clearSkyUvAt(forecast.data, date, time);
		if (clear === null) return null;
		if (forecastSky?.night) return 'night';
		return clear < 0.05 ? 'tooLow' : 'some';
	});

	/** The forecast can't be used: failed, or no data for that date and time. */
	const forecastUnavailable = $derived(
		s.sky === 'forecast' &&
			(forecastStatus === 'error' || (forecast?.key === placeKey && forecastFactor === null))
	);
	/** The full list of skies shows only on request, or when the forecast can't be used. */
	let pickingSky = $state(false);
	const showSkyPicker = $derived(pickingSky || forecastUnavailable);

	/** Share of clear-sky UV the sky lets through: the forecast's, or the picked sky's typical value. */
	const cloudFactor = $derived(s.sky === 'forecast' ? (forecastFactor ?? 1) : MANUAL_SKIES[s.sky]);

	// --- Exposure ----------------------------------------------------------------

	const skin = $derived(skinFor(s.setup.outfit, s.setup.overrides));

	function setNow() {
		({ date, time } = roundedNow(s.place.timezone));
	}

	// --- Result ------------------------------------------------------------------

	/** Minutes in the sun, ending by midnight: the day strip and the model work within one day. */
	const duration = $derived(
		Math.min(MAX_DURATION - (hour * 60 + minute), Math.max(1, Math.round(number(s.duration, 15))))
	);

	/** Share of clear-sky UV the sky lets through, hour by hour for the forecast. */
	const cloudAt = $derived.by(() => {
		const data = s.sky === 'forecast' && forecast?.key === placeKey ? forecast.data : null;
		const fixed = cloudFactor;
		return (at: string) => (data ? (cloudFactorAt(data, date, at) ?? fixed) : fixed);
	});

	/**
	 * The same, for the model, which asks by instant, every minute. Looked up once per quarter
	 * hour: every time zone is a whole number of quarter hours from UTC, so a quarter hour never
	 * straddles two local hours of the forecast.
	 */
	const cloudAtInstant = $derived.by(() => {
		if (s.sky !== 'forecast' || forecast?.key !== placeKey) return cloudFactor;
		const lookUp = cloudAt;
		const zone = s.place.timezone;
		const quarters = new Map<number, number>();
		return (instant: Date) => {
			const quarter = Math.floor(instant.getTime() / 900_000);
			let factor = quarters.get(quarter);
			if (factor === undefined) {
				factor = lookUp(nowInZone(zone, instant).time);
				quarters.set(quarter, factor);
			}
			return factor;
		};
	});

	/**
	 * What the forecast clouds let through over the session: lowest and highest, from the hours
	 * it touches that have UV to speak of (at night, or with the sun at the horizon, a share of
	 * clear-sky UV means nothing). Null when there is no such hour.
	 */
	const forecastRange = $derived.by(() => {
		if (s.sky !== 'forecast' || forecast?.key !== placeKey || !date || !time) return null;
		const data = forecast.data;
		const factors: number[] = [];
		const from = hour * 60 + minute;
		for (let h = hour; h <= Math.floor((from + duration - 1) / 60); h++) {
			const at = `${pad(h)}:00`;
			const clear = clearSkyUvAt(data, date, at);
			const factor = cloudFactorAt(data, date, at);
			if (clear === null || clear < 0.05 || factor === null || skyAt(data, date, at)?.night)
				continue;
			factors.push(factor);
		}
		if (!factors.length) return null;
		const low = wholePercent.format(Math.min(...factors));
		const high = wholePercent.format(Math.max(...factors));
		const until = from + duration;
		return {
			from: time,
			until: `${pad(Math.floor(until / 60) % 24)}:${pad(until % 60)}`,
			// "20–95%": the low end as a bare number, the sign once, as the locale places it.
			percent: low === high ? high : `${Math.round(Math.min(...factors) * 100)}⁠–⁠${high}`
		};
	});

	const result = $derived.by(() => {
		if (!date || !time) return null;
		const start = zonedDateTimeToInstant(date, time, s.place.timezone);
		if (Number.isNaN(start.getTime())) return null;
		return estimateExposure({
			latitude: s.place.latitude,
			longitude: s.place.longitude,
			start,
			durationMinutes: duration,
			phototype: s.phototype,
			age: number(s.age, 30),
			skin,
			posture: s.setup.pose.posture,
			facing: s.setup.pose.facing,
			surface: s.surface,
			altitudeMeters: number(s.altitude, 0),
			spf: s.spf || undefined,
			cloudFactor: cloudAtInstant
		});
	});

	const wholePercent = $derived(
		new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 })
	);
	const timesFormat = $derived(new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }));
	/** "30–75 %" of a daily value; "5–11×" once even the low end is twice it. */
	const asTimes = (low: number, of: number) => low / of >= 2;
	function shareOf(low: number, high: number, of: number): string {
		if (asTimes(low, of))
			return m.calc_result_times({
				low: timesFormat.format(low / of),
				high: timesFormat.format(high / of)
			});
		return m.calc_result_daily_range({
			low: wholePercent.format(low / of),
			high: wholePercent.format(high / of)
		});
	}
	const meterAt = (iu: number, of: number) => Math.min(100, (iu / of) * 100);
	const microgramFormat = $derived(new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }));
	const micrograms = (iu: number) =>
		microgramFormat.format(
			iu < 400 ? Math.round(toMicrograms(iu) * 10) / 10 : Math.round(toMicrograms(iu))
		);
	/** Where the result's range sits on the adequate-intake meter, in percent. */
	const meter = $derived({
		low: result ? meterAt(result.iuLow, ADEQUATE_INTAKE_IU) : 0,
		high: result ? meterAt(result.iuHigh, ADEQUATE_INTAKE_IU) : 0
	});

	const burnsDuringSession = $derived(
		result?.minutesToBurn !== null && result !== null && result.minutesToBurn <= duration
	);
</script>

<!-- The phototype tooltip is placed with fixed coordinates: close it rather than let it drift. -->
<svelte:window onkeydown={onTipKeydown} onresize={hideTip} />
<svelte:document onscrollcapture={hideTip} />

<div class="calculator">
	<div class="inputs">
		<fieldset>
			<legend><h2>{m.calc_section_place()}</h2></legend>

			<!-- The place in use comes first; searching is one tap away, not the first thing you see.
			     Your own location says so: inline on wide screens ("Your location: Catamarruch"), as a
			     small label above on phones, where Change shrinks to its icon. -->
			<div class="current-place" class:yours={s.place.fromDevice}>
				{#if s.place.fromDevice}
					<span class="place-label narrow-only">{m.calc_place_current()}</span>
				{/if}
				<svg
					viewBox="0 0 11 13"
					width="22"
					height="26"
					shape-rendering="crispEdges"
					aria-hidden="true"
				>
					{#each PIN as run, i (i)}
						<rect x={run.x} y={run.y} width={run.w} height="1" fill={run.color} />
					{/each}
				</svg>
				<span class="place-text">
					<strong>
						{#if !s.place.fromDevice}
							{s.place.name}
						{:else if s.place.name}
							<span class="wide-only nowrap">{m.calc_place_current()}:</span>
							{s.place.name}
						{:else}
							<span class="wide-only">{m.calc_place_current()}</span>
							<span class="narrow-only">{coordinates}</span>
						{/if}
					</strong>
					{#if s.place.fromDevice && !s.place.name}
						<span class="muted wide-only">{coordinates}</span>
					{:else if s.place.detail}
						<span class="muted">{s.place.detail}</span>
					{/if}
				</span>
				{#if !changingPlace}
					<IconButton icon="replace" onclick={openPlacePicker}>
						<span class="change-text">{m.calc_place_change()}</span>
					</IconButton>
				{/if}
			</div>

			{#if changingPlace}
				<div class="place-picker">
					<PlaceSearch onselect={selectPlace} focusOnMount />

					<div class="row">
						<button type="button" class="secondary" onclick={useMyLocation} disabled={locating}>
							{#if locating}
								{m.calc_place_locating()}
							{:else if s.place.fromDevice}
								{m.calc_place_update_location()}
							{:else}
								{m.calc_place_use_location()}
							{/if}
						</button>
					</div>
					{#if locationError}<p class="error" role="alert">{m.calc_place_location_error()}</p>{/if}

					<details>
						<summary>{m.calc_place_coordinates()}</summary>
						<form class="coordinates" onsubmit={applyCoordinates}>
							<label>
								{m.calc_latitude()}
								<input type="number" step="any" min="-90" max="90" bind:value={latitudeInput} />
							</label>
							<label>
								{m.calc_longitude()}
								<input type="number" step="any" min="-180" max="180" bind:value={longitudeInput} />
							</label>
							<button type="submit" class="secondary" disabled={!coordinatesValid}>
								{m.calc_apply()}
							</button>
						</form>
					</details>

					<p>
						<button type="button" class="link" onclick={() => (changingPlace = false)}>
							{m.calc_cancel()}
						</button>
					</p>
				</div>
			{/if}

			<div class="grid-2">
				<label>
					{m.calc_surface()}
					<select bind:value={s.surface}>
						{#each SURFACES as surface (surface)}
							<option value={surface}>{surfaceLabel[surface]()}</option>
						{/each}
					</select>
				</label>
				<label>
					{m.calc_altitude()}
					<input type="number" min="-500" max="9000" step="10" bind:value={s.altitude} />
				</label>
			</div>

			<fieldset class="sky">
				<legend class="label">{m.calc_sky()}</legend>
				{#if showSkyPicker}
					{#if forecastUnavailable}
						<p class="hint" role="status">
							{forecastStatus === 'error' ? m.calc_forecast_error() : m.calc_forecast_unavailable()}
						</p>
					{/if}
					<div class="skies">
						<label class="sky-card">
							<input
								type="radio"
								name="sky"
								value="forecast"
								bind:group={s.sky}
								onchange={() => (pickingSky = false)}
							/>
							<WeatherIcon kind={forecastSky?.kind ?? 'partlyCloudy'} night={forecastSky?.night} />
							<span class="sky-name">{m.calc_sky_forecast_card()}</span>
							<span class="sky-uv">Open-Meteo</span>
						</label>
						{#each MANUAL_SKY_KINDS as kind (kind)}
							<label class="sky-card">
								<input
									type="radio"
									name="sky"
									value={kind}
									bind:group={s.sky}
									onchange={() => (pickingSky = false)}
								/>
								<WeatherIcon {kind} />
								<span class="sky-name">{skyLabel[kind]()}</span>
								<span class="sky-uv">
									{m.calc_sky_lets_through({ percent: percentFormat.format(MANUAL_SKIES[kind]) })}
								</span>
							</label>
						{/each}
					</div>
				{:else}
					<div class="sky-now" role="status">
						{#if s.sky !== 'forecast'}
							<WeatherIcon kind={s.sky} size={48} />
							<p>
								{m.calc_sky_picked({
									sky: skyLabel[s.sky](),
									percent: percentFormat.format(MANUAL_SKIES[s.sky])
								})}
							</p>
						{:else if forecastSky && forecastFactor !== null}
							<WeatherIcon kind={forecastSky.kind} night={forecastSky.night} size={48} />
							<p>
								<strong>
									{m.calc_forecast_sky({
										time: `${time.slice(0, 2)}:00`,
										sky: skyLabel[forecastSky.kind]()
									})}
								</strong>
								<br />
								{#if forecastRange}
									{m.calc_forecast_factor(forecastRange)}
								{:else if forecastUv === 'night'}
									{m.calc_forecast_night()}
								{:else}
									{m.calc_forecast_too_low()}
								{/if}
							</p>
						{:else}
							<p class="hint">{m.calc_forecast_loading()}</p>
						{/if}
					</div>
					<p class="sky-actions">
						{#if s.sky !== 'forecast'}
							<button type="button" class="link" onclick={() => (s.sky = 'forecast')}>
								{m.calc_sky_use_forecast()}
							</button>
							·
						{/if}
						<button type="button" class="link" onclick={() => (pickingSky = true)}>
							{m.calc_sky_change()}
						</button>
					</p>
				{/if}
			</fieldset>
		</fieldset>

		<fieldset>
			<legend><h2>{m.calc_section_when()}</h2></legend>
			{#if date}
				<div class="grid-2">
					<fieldset class="inline">
						<legend class="label">{m.calc_date()}</legend>
						<div class="selects date-selects">
							<select
								aria-label={m.calc_day()}
								bind:value={() => day, (d) => setDate(year, month, d)}
							>
								{#each Array.from({ length: daysIn(year, month) }, (_, i) => i + 1) as d (d)}
									<option value={d}>{d}</option>
								{/each}
							</select>
							<select
								aria-label={m.calc_month()}
								bind:value={() => month, (mo) => setDate(year, mo, day)}
							>
								{#each monthNames as name, i (i)}
									<option value={i + 1}>{name}</option>
								{/each}
							</select>
							<select
								aria-label={m.calc_year()}
								bind:value={() => year, (y) => setDate(y, month, day)}
							>
								{#each YEARS as y (y)}
									<option value={y}>{y}</option>
								{/each}
							</select>
						</div>
					</fieldset>
				</div>
				<SunWindow
					{date}
					timeZone={s.place.timezone}
					latitude={s.place.latitude}
					longitude={s.place.longitude}
					altitude={number(s.altitude, 0)}
					{cloudAt}
					bind:start={
						() => hour * 60 + minute, (v) => (time = `${pad(Math.floor(v / 60))}:${pad(v % 60)}`)
					}
					bind:duration={() => duration, (v) => (s.duration = v)}
				/>
			{/if}
			<p class="hint">
				{m.calc_time_zone({ zone: zoneName })} ·
				<button type="button" class="link" onclick={setNow}>{m.calc_now()}</button>
			</p>
		</fieldset>

		<fieldset>
			<legend><h2>{m.calc_section_you()}</h2></legend>
			<fieldset class="inline">
				<legend class="label">{m.calc_sex()}</legend>
				<div class="sexes">
					{#each SEXES as sex (sex)}
						<label class="pill">
							<input type="radio" name="sex" value={sex} bind:group={s.sex} />
							<span>{sexLabel[sex]()}</span>
						</label>
					{/each}
				</div>
			</fieldset>
			<!-- Swatches in each skin colour. Hover, selection and focus are drawn as rings
			     outside the swatch, so its colour is never tinted. -->
			<fieldset class="inline">
				<legend class="label">{m.calc_phototype()}</legend>
				<div class="phototypes">
					{#each PHOTOTYPES as type (type)}
						<!-- Colours come from the stylesheet by data-type: the CSP forbids inline styles. -->
						<label
							class="phototype"
							data-type={type}
							onpointerenter={(event) => onSwatchPointerEnter(event, type)}
							onpointerleave={hideTipSoon}
						>
							<input
								type="radio"
								name="phototype"
								value={type}
								bind:group={s.phototype}
								onfocus={(event) => onSwatchFocus(event, type)}
								onblur={hideTip}
							/>
							<span class="swatch" aria-hidden="true">{PHOTOTYPE_NUMERALS[type]}</span>
							<span class="sr-only">{phototypeLabel[type]()}</span>
						</label>
					{/each}
				</div>
				<p class="phototype-description">{phototypeLabel[s.phototype]()}</p>
				<div
					bind:this={tip}
					class="phototype-tip"
					popover="manual"
					aria-hidden="true"
					onpointerenter={() => clearTimeout(tipHideTimer)}
					onpointerleave={hideTipSoon}
				>
					{phototypeLabel[tipType]()}
				</div>
			</fieldset>
			<div class="grid-2">
				<label>
					{m.calc_age()}
					<input type="number" min="1" max="120" bind:value={s.age} />
				</label>
				<label>
					{m.calc_sunscreen()}
					<select bind:value={s.spf}>
						{#each SPF_OPTIONS as spf (spf)}
							<option value={spf}>
								{spf === 0 ? m.calc_sunscreen_none() : m.calc_spf({ value: spf })}
							</option>
						{/each}
					</select>
				</label>
			</div>
		</fieldset>

		<fieldset>
			<legend><h2>{m.calc_section_body()}</h2></legend>
			<DummyEditor
				bind:setup={s.setup}
				bind:saved={s.savedSetups}
				sex={s.sex}
				patchMed={result?.patchMed ?? null}
			/>
		</fieldset>
	</div>

	<aside class="result" aria-live="polite" aria-labelledby="result-heading">
		<div class="result-head">
			<h2 id="result-heading">{m.calc_result_heading()}</h2>
			{#if result && result.exposedFraction > 0 && !result.noMeaningfulSynthesis}
				<ShareResult
					low={numberFormat.format(result.iuLow)}
					high={numberFormat.format(result.iuHigh)}
					length={lengthLabel(duration)}
					daily={shareOf(result.iuLow, result.iuHigh, ADEQUATE_INTAKE_IU)}
					dailyTimes={asTimes(result.iuLow, ADEQUATE_INTAKE_IU)}
					place={s.place.name ?? null}
					date={dateLabel}
					sky={s.sky === 'forecast' ? (forecastSky?.kind ?? 'clear') : s.sky}
					surface={s.surface}
				/>
			{/if}
		</div>
		<p class="muted">
			{placeName} · {dateLabel}, {time}
		</p>

		{#if result}
			{#if result.exposedFraction === 0}
				<p class="none">{m.calc_result_no_skin()}</p>
			{:else if result.noMeaningfulSynthesis}
				<p class="none">{m.calc_result_none()}</p>
			{:else}
				<p class="iu">
					{m.calc_result_iu({
						low: numberFormat.format(result.iuLow),
						high: numberFormat.format(result.iuHigh)
					})}
				</p>
				<p class="iu-label">
					{m.calc_result_micrograms({
						low: micrograms(result.iuLow),
						high: micrograms(result.iuHigh)
					})}
					{m.calc_result_iu_label()}
				</p>

				<h3>
					{m.calc_result_daily_heading()}
					<InfoTip text={m.calc_result_daily_note()} label={m.calc_info()} />
				</h3>
				<dl class="daily">
					<div class="daily-row">
						<dt>{m.calc_result_daily_adequate({ iu: numberFormat.format(ADEQUATE_INTAKE_IU) })}</dt>
						<dd>{shareOf(result.iuLow, result.iuHigh, ADEQUATE_INTAKE_IU)}</dd>
						<svg class="meter" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true">
							<rect class="track" x="0" y="0" width="100" height="6" rx="3" />
							<rect
								class="span"
								x={Math.min(meter.low, 98.5)}
								y="0"
								width={Math.max(1.5, meter.high - meter.low)}
								height="6"
								rx="3"
							/>
						</svg>
					</div>
				</dl>
			{/if}

			{#if result.minutesToBurn !== null && result.firstToBurn !== null}
				<p class="burn" class:warning={burnsDuringSession}>
					{m.calc_result_burn_first({
						part: lowerFirst(patchLabel[result.firstToBurn](), locale),
						minutes: numberFormat.format(result.minutesToBurn)
					})}
				</p>
				{#if burnsDuringSession}<p class="warning-text">{m.calc_result_burn_warning()}</p>{/if}
			{:else if result.exposedFraction > 0}
				<p class="burn safe">{m.calc_result_no_burn()}</p>
			{/if}

			<h3>{m.calc_result_details()}</h3>
			<dl>
				<dt>{m.calc_result_peak_uv()}</dt>
				<dd>{numberFormat.format(Math.round(result.peakUvIndex * 10) / 10)}</dd>
				<dt>
					{m.calc_result_sun_height()}
					{#if result.shadowLongerThanHeight && !result.noMeaningfulSynthesis}
						<InfoTip text={m.calc_result_shadow()} label={m.calc_info()} />
					{/if}
				</dt>
				<dd>{numberFormat.format(Math.max(0, Math.round(result.maxSunElevation)))}°</dd>
				<dt>{m.calc_result_skin()}</dt>
				<dd>{percentFormat.format(result.exposedFraction)}</dd>
				<dt>{m.calc_result_dose()}</dt>
				<dd>{percentFormat.format(result.medFraction)}</dd>
			</dl>
		{:else}
			<p class="iu" aria-hidden="true">—</p>
		{/if}
	</aside>
</div>

<style>
	.sexes {
		display: flex;
		gap: var(--space-2);
	}

	.pill {
		position: relative;
	}

	.pill input,
	.sky-card input {
		position: absolute;
		inset: 0;
		opacity: 0;
		margin: 0;
		cursor: pointer;
	}

	.pill span {
		display: inline-block;
		padding: var(--space-1) var(--space-4);
		border: 1px solid var(--color-border);
		border-radius: 999px;
		cursor: pointer;
	}

	.pill input:checked + span {
		border-color: var(--color-accent);
		background: var(--color-accent);
		color: var(--color-accent-text);
	}

	.pill input:focus-visible + span,
	.sky-card:has(input:focus-visible) {
		outline: 3px solid var(--color-accent);
		outline-offset: 2px;
	}

	.phototypes {
		display: flex;
		flex-wrap: wrap;
		/* Room for the rings drawn outside each swatch. */
		gap: var(--space-3);
		padding: var(--space-2);
	}

	.phototype {
		position: relative;
		display: block;
	}

	/*
	 * Approximate skin colour of each phototype, with a text colour that keeps WCAG 2 AA
	 * contrast (4.5:1 or more) on it. Ratios: I 13.2, II 10.4, III 7.8, IV 4.8 (dark text);
	 * V 7.4, VI 14.7 (white text). Kept here, not in inline styles, because the CSP
	 * (style-src 'self' in vite.config.ts) makes browsers drop style attributes.
	 */
	.phototype[data-type='1'] {
		--skin: #f7dcc8;
		--skin-text: #1f1a14;
	}
	.phototype[data-type='2'] {
		--skin: #ecc09c;
		--skin-text: #1f1a14;
	}
	.phototype[data-type='3'] {
		--skin: #d9a37a;
		--skin-text: #1f1a14;
	}
	.phototype[data-type='4'] {
		--skin: #b57a52;
		--skin-text: #1f1a14;
	}
	.phototype[data-type='5'] {
		--skin: #7a4a2e;
		--skin-text: #ffffff;
	}
	.phototype[data-type='6'] {
		--skin: #3b2219;
		--skin-text: #ffffff;
	}

	.phototype input {
		position: absolute;
		inset: 0;
		z-index: 1;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}

	.swatch {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		/* A transparent border shows up as an outline in Windows high-contrast mode. */
		border: 1px solid transparent;
		border-radius: 50%;
		background: var(--skin);
		/* A faint edge so the lightest and darkest swatches stand out from the page. */
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--color-text) 25%, transparent);
		color: var(--skin-text);
		font-weight: 700;
	}

	/* Hover: a thin ring outside the swatch, never a tint over it. */
	.phototype:hover .swatch {
		outline: 2px solid var(--color-muted);
		outline-offset: 3px;
	}

	/* Selected: a thicker ring in the accent colour (4.1:1 or more on the page; 3:1 needed). */
	.phototype:has(input:checked) .swatch {
		outline: 3px solid var(--color-accent);
		outline-offset: 3px;
	}

	/* Keyboard focus: a dashed ring further out, so it can sit next to the selected ring. */
	.phototype:has(input:focus-visible) .swatch::after {
		content: '';
		position: absolute;
		inset: -10px;
		border: 2px dashed var(--color-text);
		border-radius: 50%;
	}

	.phototype-description {
		margin: 0;
		font-size: var(--text-sm);
	}

	/* Same look as InfoTip's note. */
	.phototype-tip {
		position: fixed;
		inset: auto;
		margin: 0;
		width: max-content;
		max-width: min(18rem, calc(100vw - 16px));
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: calc(var(--radius) / 2);
		background: var(--color-surface);
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.3);
		color: var(--color-text);
		font-size: var(--text-sm);
		font-weight: 400;
		line-height: var(--leading-snug);
	}

	.skies {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
		gap: var(--space-2);
	}

	.sky-card {
		position: relative;
		display: grid;
		justify-items: center;
		gap: 2px;
		padding: var(--space-2);
		border: 1px solid var(--color-border);
		border-radius: calc(var(--radius) / 1.5);
		text-align: center;
		cursor: pointer;
	}

	.sky-card:has(input:checked) {
		border-color: var(--color-accent);
		box-shadow: inset 0 0 0 1px var(--color-accent);
	}

	.sky-name {
		font-size: var(--text-sm);
		font-weight: 600;
		line-height: var(--leading-tight);
	}

	.sky-uv {
		font-size: var(--text-sm);
		color: var(--color-muted);
	}

	/* Pin, name and Change side by side. On phones your own location adds a small label above,
	   and Change, its icon alone, stays centred on the whole block. */
	.current-place {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: var(--space-1) var(--space-3);
	}

	.current-place svg {
		color: var(--color-accent); /* the pin's pixels are currentColor */
	}

	.place-text {
		display: grid;
		font-size: var(--text-base);
	}

	.place-text .muted {
		font-size: var(--text-sm);
	}

	.nowrap {
		white-space: nowrap;
	}

	.narrow-only {
		display: none;
	}

	@media (max-width: 30rem) {
		.narrow-only {
			display: inline;
		}

		.wide-only {
			display: none;
		}

		.place-label {
			grid-column: 1 / 3;
			color: var(--color-muted);
			font-size: var(--text-sm);
			letter-spacing: 0.06em;
			text-transform: uppercase;
		}

		.yours svg,
		.yours .place-text {
			grid-row: 2;
		}

		/* Centred on the label and the name together. */
		.yours :global(.icon-button) {
			grid-column: 3;
			grid-row: 1 / span 2;
		}

		.place-text strong {
			font-size: var(--text-lg);
			line-height: var(--leading-tight);
		}

		.current-place :global(.icon-button) {
			width: 2.75rem;
			height: 2.75rem;
			padding: 0;
		}

		/* The icon alone on screen; the word stays the button's name. */
		.change-text {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}

	.place-picker {
		display: grid;
		gap: var(--space-3);
		padding: var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: calc(var(--radius) / 1.5);
	}

	.place-picker > p {
		margin: 0;
	}

	.sky-now {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}

	.sky-now p {
		margin: 0;
	}

	.sky-actions {
		margin: var(--space-2) 0 0;
		font-size: var(--text-sm);
	}

	.daily {
		display: grid;
		grid-template-columns: 1fr;
		gap: var(--space-3);
	}

	.daily-row {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 2px var(--space-2);
	}

	.daily-row dd {
		margin: 0;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.meter {
		grid-column: 1 / -1;
		width: 100%;
		height: 0.5rem;
	}

	.meter .track {
		fill: var(--color-border);
	}

	.meter .span {
		fill: var(--color-accent);
	}

	.calculator {
		display: grid;
		gap: var(--space-5);
		align-items: start;
	}

	@media (min-width: 60rem) {
		.calculator {
			grid-template-columns: minmax(0, 1fr) 22rem;
		}

		/* The result scrolls on its own, so it never waits for the page to reach its end. */
		.result {
			position: sticky;
			top: var(--space-3);
			max-height: calc(100vh - 2 * var(--space-3));
			overflow-y: auto;
			overscroll-behavior: contain;
		}
	}

	.inputs {
		display: grid;
		gap: var(--space-4);
	}

	fieldset {
		display: grid;
		gap: var(--space-3);
		margin: 0;
		padding: var(--space-4);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		background: var(--color-surface);
	}

	legend {
		padding: 0 var(--space-2);
		font-weight: 800;
		font-size: var(--text-lg);
		line-height: var(--leading-tight);
	}

	/* Section titles are headings inside their legends, so the page outline runs h1 → h2 → h3;
	   they keep the legend's look. */
	legend > h2 {
		margin: 0;
		font: inherit;
	}

	fieldset.sky,
	fieldset.inline {
		padding: 0;
		border: 0;
		background: none;
	}

	fieldset.sky legend,
	fieldset.inline legend {
		padding: 0;
		margin-bottom: var(--space-2);
	}

	label {
		display: grid;
		gap: var(--space-1);
		font-weight: 600;
	}

	.grid-2 {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
		gap: var(--space-3);
	}

	.selects {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	/* Each dropdown keeps room for its longest value; on a narrow phone the year wraps below. */
	.date-selects {
		flex-wrap: wrap;
	}

	.date-selects select {
		flex: 1 1 4em;
	}

	.date-selects select:nth-child(2) {
		flex: 2.5 1 7em;
	}

	.date-selects select:nth-child(3) {
		flex-basis: 5em;
	}

	.coordinates {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
		align-items: end;
		gap: var(--space-2);
		margin-top: var(--space-2);
	}

	details summary {
		cursor: pointer;
		color: var(--color-accent-ink);
	}

	.label {
		margin: 0;
		font-weight: 600;
		font-size: var(--text-base);
		line-height: var(--leading-body);
	}

	.muted {
		color: var(--color-muted);
	}

	.hint {
		margin: 0;
		font-size: var(--text-sm);
		color: var(--color-muted);
	}

	.error {
		margin: 0;
		color: var(--color-warning);
	}

	button {
		font: inherit;
		cursor: pointer;
	}

	button:disabled {
		cursor: not-allowed;
		opacity: 0.6;
	}

	.secondary {
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-accent);
		border-radius: calc(var(--radius) / 2);
		background: none;
		color: var(--color-accent-ink);
		font-weight: 600;
	}

	.link {
		padding: 0;
		border: 0;
		background: none;
		color: var(--color-accent-ink);
		text-decoration: underline;
	}

	.result {
		padding: var(--space-4);
		border: 2px solid var(--color-accent);
		border-radius: var(--radius);
		background: var(--color-surface);
	}

	.result-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2) var(--space-3);
	}

	.result h2 {
		margin: 0;
		font-size: var(--text-lg);
	}

	.result h3 {
		margin: var(--space-4) 0 var(--space-2);
		font-size: var(--text-base);
	}

	.iu {
		margin: var(--space-3) 0 0;
		font-size: var(--text-2xl);
		font-weight: 800;
		line-height: var(--leading-tight);
		color: var(--color-accent);
	}

	.iu-label {
		margin: 0 0 var(--space-3);
	}

	.none {
		font-size: var(--text-lg);
		font-weight: 700;
	}

	.burn {
		margin: var(--space-3) 0 0;
		font-weight: 700;
	}

	.burn.warning,
	.warning-text {
		color: var(--color-warning);
	}

	.warning-text {
		margin: 0;
	}

	dl {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: var(--space-1) var(--space-3);
		margin: 0 0 var(--space-3);
	}

	dt {
		color: var(--color-muted);
	}

	dd {
		margin: 0;
		font-weight: 600;
		text-align: right;
	}
</style>
