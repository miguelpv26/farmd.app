/** Irradiance in W/m² at an instant. */
export type IrradianceAt = (instant: Date) => number;

/**
 * Dose in J/m² received from `start` over `minutes`, integrated in steps of
 * `stepMinutes` using the irradiance at the middle of each step.
 */
export function integrateDose(
	start: Date,
	minutes: number,
	irradianceAt: IrradianceAt,
	stepMinutes = 1
): number {
	let dose = 0;
	for (let elapsed = 0; elapsed < minutes; elapsed += stepMinutes) {
		const step = Math.min(stepMinutes, minutes - elapsed);
		const middle = new Date(start.getTime() + (elapsed + step / 2) * 60_000);
		dose += irradianceAt(middle) * step * 60;
	}
	return dose;
}

/**
 * Minutes from `start` until the accumulated dose reaches `threshold` J/m²,
 * or null if it doesn't within `maxMinutes`. Resolution: one step (the end of the step in
 * which the threshold is crossed is returned).
 */
export function minutesToReachDose(
	start: Date,
	threshold: number,
	irradianceAt: IrradianceAt,
	maxMinutes = 480,
	stepMinutes = 1
): number | null {
	let dose = 0;
	for (let elapsed = 0; elapsed < maxMinutes; elapsed += stepMinutes) {
		const step = Math.min(stepMinutes, maxMinutes - elapsed);
		const middle = new Date(start.getTime() + (elapsed + step / 2) * 60_000);
		dose += irradianceAt(middle) * step * 60;
		if (dose >= threshold) return elapsed + step;
	}
	return null;
}
