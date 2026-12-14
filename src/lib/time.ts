/**
 * Wall-clock time in an IANA time zone ⇄ absolute instants, using only Intl
 * (no date library). The session time is the local time of the chosen place,
 * not of the device.
 */

function partsInZone(instant: Date, timeZone: string) {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone,
		hourCycle: 'h23',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit'
	}).formatToParts(instant);
	const get = (type: Intl.DateTimeFormatPartTypes) =>
		parts.find((p) => p.type === type)?.value ?? '00';
	return {
		year: get('year'),
		month: get('month'),
		day: get('day'),
		hour: get('hour'),
		minute: get('minute'),
		second: get('second')
	};
}

/** Offset of `timeZone` from UTC at `instantMs`, in milliseconds (positive east of Greenwich). */
function offsetMs(instantMs: number, timeZone: string): number {
	const p = partsInZone(new Date(instantMs), timeZone);
	const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
	return asUtc - Math.floor(instantMs / 1000) * 1000;
}

export function isValidTimeZone(timeZone: string): boolean {
	try {
		new Intl.DateTimeFormat('en-US', { timeZone });
		return true;
	} catch {
		return false;
	}
}

export function deviceTimeZone(): string {
	return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

/**
 * The instant at which it is `date` (YYYY-MM-DD) `time` (HH:MM) in `timeZone`.
 * In the hour skipped by a DST change it moves forward; in the repeated hour it takes the first.
 */
export function zonedDateTimeToInstant(date: string, time: string, timeZone: string): Date {
	const [y = 1970, mo = 1, d = 1] = date.split('-').map(Number);
	const [h = 0, mi = 0] = time.split(':').map(Number);
	const guess = Date.UTC(y, mo - 1, d, h, mi);
	const first = offsetMs(guess, timeZone);
	const candidate = guess - first;
	const second = offsetMs(candidate, timeZone);
	return new Date(second === first ? candidate : guess - second);
}

/** Current date (YYYY-MM-DD) and time (HH:MM) in `timeZone`. */
export function nowInZone(timeZone: string, now = new Date()): { date: string; time: string } {
	const p = partsInZone(now, timeZone);
	return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
