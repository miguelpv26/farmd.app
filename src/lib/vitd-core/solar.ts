/**
 * Sun position from the NOAA solar calculator equations
 * (Meeus, "Astronomical Algorithms"; NOAA Global Monitoring Laboratory).
 * Accurate to well under 0.1° for 1900–2100, which is far more than UV modelling needs.
 * Atmospheric refraction is ignored: it only matters within a few degrees of the horizon,
 * where there is no vitamin D synthesis anyway.
 */

const RAD = Math.PI / 180;

/** Julian centuries since J2000.0 for an instant. */
function julianCentury(date: Date): number {
	const julianDay = date.getTime() / 86_400_000 + 2_440_587.5;
	return (julianDay - 2_451_545) / 36_525;
}

interface SolarTerms {
	/** Solar declination in degrees. */
	declination: number;
	/** Equation of time in minutes (apparent minus mean solar time). */
	equationOfTime: number;
}

function solarTerms(date: Date): SolarTerms {
	const t = julianCentury(date);
	const meanLongitude = (280.46646 + t * (36_000.76983 + t * 0.0003032)) % 360;
	const meanAnomaly = 357.52911 + t * (35_999.05029 - 0.0001537 * t);
	const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);

	const m = meanAnomaly * RAD;
	const center =
		Math.sin(m) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
		Math.sin(2 * m) * (0.019993 - 0.000101 * t) +
		Math.sin(3 * m) * 0.000289;

	const omega = (125.04 - 1934.136 * t) * RAD;
	const apparentLongitude = (meanLongitude + center - 0.00569 - 0.00478 * Math.sin(omega)) * RAD;

	const meanObliquity =
		23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
	const obliquity = (meanObliquity + 0.00256 * Math.cos(omega)) * RAD;

	const declination = Math.asin(Math.sin(obliquity) * Math.sin(apparentLongitude)) / RAD;

	const y = Math.tan(obliquity / 2) ** 2;
	const l0 = meanLongitude * RAD;
	const e = eccentricity;
	const equationOfTime =
		(4 / RAD) *
		(y * Math.sin(2 * l0) -
			2 * e * Math.sin(m) +
			4 * e * y * Math.sin(m) * Math.cos(2 * l0) -
			0.5 * y * y * Math.sin(4 * l0) -
			1.25 * e * e * Math.sin(2 * m));

	return { declination, equationOfTime };
}

export function solarDeclination(date: Date): number {
	return solarTerms(date).declination;
}

export function equationOfTime(date: Date): number {
	return solarTerms(date).equationOfTime;
}

/** Solar zenith angle in degrees (0 = overhead, 90 = horizon, >90 = night). */
export function solarZenith(date: Date, latitude: number, longitude: number): number {
	const { declination, equationOfTime: eot } = solarTerms(date);
	const minutesUtc =
		date.getUTCHours() * 60 +
		date.getUTCMinutes() +
		date.getUTCSeconds() / 60 +
		date.getUTCMilliseconds() / 60_000;
	const trueSolarTime = (((minutesUtc + eot + 4 * longitude) % 1440) + 1440) % 1440;
	const hourAngle = (trueSolarTime / 4 - 180) * RAD;

	const lat = latitude * RAD;
	const dec = declination * RAD;
	const cosZenith =
		Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle);
	return Math.acos(Math.min(1, Math.max(-1, cosZenith))) / RAD;
}

/** Solar elevation in degrees above the horizon (negative at night). */
export function solarElevation(date: Date, latitude: number, longitude: number): number {
	return 90 - solarZenith(date, latitude, longitude);
}
