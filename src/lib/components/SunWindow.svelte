<script lang="ts">
	/*
	 * When you're in the sun, as a window on a strip of the day: drag its two edges, or pick the
	 * exact times in the dropdowns underneath; drag the window itself to move it whole. Behind it, the day's UV index, so you see where the
	 * window sits against the strongest sun.
	 */
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { zonedDateTimeToInstant } from '#lib/time.js';
	import { solarZenith } from '#lib/vitd-core/solar.js';
	import { altitudeFactor, clearSkyUvIndex } from '#lib/vitd-core/uv.js';
	import { lengthLabel } from './labels';

	interface Props {
		/** YYYY-MM-DD, in the place's time zone. */
		date: string;
		timeZone: string;
		latitude: number;
		longitude: number;
		altitude: number;
		/** Share of clear-sky UV the sky lets through at a time of day (HH:MM). */
		cloudAt: (time: string) => number;
		/** Minutes after midnight. */
		start: number;
		/** Minutes in the sun. */
		duration: number;
	}

	let {
		date,
		timeZone,
		latitude,
		longitude,
		altitude,
		cloudAt,
		start = $bindable(),
		duration = $bindable()
	}: Props = $props();

	const DAY = 24 * 60;
	const STEP = 5;
	const SAMPLE = 10;
	const pad = (n: number) => String(n).padStart(2, '0');
	const clock = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
	const HOURS = Array.from({ length: 24 }, (_, i) => i);
	const MINUTES = Array.from({ length: 60 / STEP }, (_, i) => i * STEP);

	const end = $derived(start + duration);

	/** UV index every 10 minutes of the day. */
	const samples = $derived.by(() => {
		const lift = altitudeFactor(altitude);
		const out: { t: number; uv: number }[] = [];
		for (let t = 0; t <= DAY; t += SAMPLE) {
			const time = clock(Math.min(t, DAY - 1));
			const zenith = solarZenith(zonedDateTimeToInstant(date, time, timeZone), latitude, longitude);
			const uv = clearSkyUvIndex(zenith) * lift * cloudAt(time);
			out.push({ t, uv });
		}
		return out;
	});

	/** The daylight hours, widened to whole hours and to include the chosen window. */
	const span = $derived.by(() => {
		const lit = samples.filter((p) => p.uv > 0.05);
		const first = lit[0]?.t ?? 0;
		const last = lit.at(-1)?.t ?? DAY;
		const lo = Math.max(0, Math.floor(Math.min(first - 30, start) / 60) * 60);
		const hi = Math.min(DAY, Math.ceil(Math.max(last + 30, end) / 60) * 60);
		return { lo, hi, width: hi - lo };
	});

	/*
	 * The UV axis follows the day: it reaches just past the day's peak, so a winter curve keeps
	 * its shape. It never ends below SCALE_FLOOR, the top of the WHO's "low" band, so a
	 * low-UV day still looks low instead of as strong as a summer one.
	 */
	const SCALE_FLOOR = 3;
	const axis = $derived.by(() => {
		const peak = Math.max(...samples.map((p) => p.uv));
		const reach = Math.max(peak, SCALE_FLOOR);
		// Steps of 4 above UV 6, so VERY_HIGH is always one of the lines.
		const step = reach <= 3 ? 1 : reach <= 6 ? 2 : 4;
		const top = Math.max(Math.ceil((peak * 1.02) / step) * step, SCALE_FLOOR);
		const ticks: number[] = [];
		for (let v = 0; v <= top; v += step) ticks.push(v);
		return { top, ticks };
	});
	const y = (v: number) => (100 - (v / axis.top) * 100).toFixed(2);

	/*
	 * WHO's "very high" UV: from 8 up, its advice is to avoid the midday sun, seek shade and
	 * cover up. Its line is drawn whenever the axis reaches it; the note below the chart only
	 * on days whose UV gets there, with the hours when it does.
	 */
	const VERY_HIGH = 8;
	const veryHighTimes = $derived.by(() => {
		// Word joiners keep each range ("12:00–16:40") on one line.
		const ranges: string[] = [];
		let from: number | null = null;
		let last = 0;
		for (const p of samples) {
			if (p.uv >= VERY_HIGH) {
				from ??= p.t;
				last = p.t;
			} else if (from !== null) {
				ranges.push(`${clock(from)}\u2060–\u2060${clock(last)}`);
				from = null;
			}
		}
		if (from !== null)
			ranges.push(`${clock(from)}\u2060–\u2060${clock(Math.min(last, DAY - STEP))}`);
		if (!ranges.length) return null;
		return new Intl.ListFormat(getLocale(), { type: 'conjunction' }).format(ranges);
	});
	const inSpan = $derived(samples.filter((p) => p.t >= span.lo && p.t <= span.hi));
	const line = $derived(inSpan.map((p) => `${p.t - span.lo},${y(p.uv)}`).join(' L'));
	const uvLine = $derived(`M${line}`);
	const uvArea = $derived(`M0,100 L${line} L${span.width},100 Z`);

	const at = (min: number) => `${((min - span.lo) / span.width) * 100}%`;
	const ticks = $derived.by(() => {
		const every = span.width > 10 * 60 ? 120 : 60;
		const out: number[] = [];
		for (let t = Math.ceil(span.lo / every) * every; t <= span.hi; t += every) out.push(t);
		return out;
	});

	/** The From handle leaves the end where it is. Read it first: it follows start and duration. */
	function moveStart(to: number) {
		const until = end;
		start = Math.min(to, until - STEP);
		duration = until - start;
	}
	function moveEnd(to: number) {
		duration = Math.max(to, start + STEP) - start;
	}
	/** A start picked in the dropdowns leaves the end alone, unless it passes it. */
	function setStart(to: number) {
		const until = end;
		start = Math.min(to, DAY - 2 * STEP);
		duration = until > start ? until - start : STEP;
	}

	/*
	 * Dragging, within the strip as it was when the drag began (it widens to fit the window, and
	 * must not rescale under the pointer): an edge sets its own end, the middle moves the whole
	 * window and keeps its length.
	 */
	let strip = $state<HTMLElement>();
	type Grab = 'start' | 'end' | 'window';
	let drag = $state<{ grab: Grab; x: number; from: number; lo: number; hi: number } | null>(null);

	const snap = (min: number) => Math.round(min / STEP) * STEP;

	function moveWindow(to: number, lo: number, hi: number) {
		start = Math.min(Math.max(snap(to), lo), hi - duration);
	}

	function onGrab(event: PointerEvent, grab: Grab) {
		if (event.button !== 0) return;
		event.preventDefault();
		const target = event.currentTarget as HTMLElement;
		target.setPointerCapture(event.pointerId);
		// Pointer focus keeps the edge just handled on top once it's let go (see .edge in the CSS).
		target.focus({ preventScroll: true });
		drag = { grab, x: event.clientX, from: start, lo: span.lo, hi: span.hi };
	}

	function onDrag(event: PointerEvent) {
		if (!drag || !strip) return;
		const { grab, lo, hi } = drag;
		const box = strip.getBoundingClientRect();
		if (grab === 'window') {
			moveWindow(drag.from + ((event.clientX - drag.x) / box.width) * (hi - lo), lo, hi);
			return;
		}
		const to = snap(lo + ((event.clientX - box.left) / box.width) * (hi - lo));
		const clamped = Math.min(Math.max(to, lo), hi);
		if (grab === 'start') moveStart(clamped);
		else moveEnd(Math.min(clamped, DAY - STEP));
	}

	const endDrag = () => (drag = null);

	/** Arrow keys: 5 minutes, or 15 with Shift; Page Up and Down: an hour. */
	function keyStep(event: KeyboardEvent): number {
		const unit = event.shiftKey ? 3 * STEP : STEP;
		const by: Record<string, number> = {
			ArrowLeft: -unit,
			ArrowDown: -unit,
			ArrowRight: unit,
			ArrowUp: unit,
			PageDown: -60,
			PageUp: 60
		};
		return by[event.key] ?? 0;
	}

	function onKey(event: KeyboardEvent, grab: Grab) {
		const by = keyStep(event);
		if (!by) return;
		event.preventDefault();
		if (grab === 'window') moveWindow(start + by, 0, DAY - STEP);
		else if (grab === 'start') moveStart(Math.max(0, start + by));
		else moveEnd(Math.min(DAY - STEP, end + by));
	}
</script>

<div class="window">
	<p class="axis-title" aria-hidden="true">{m.calc_window_uv()}</p>
	<div class="chart">
		<div class="y-axis" aria-hidden="true">
			{#each axis.ticks as v (v)}
				<span style:top="{y(v)}%" class:very-high={v === VERY_HIGH}>{v}</span>
			{/each}
		</div>
		<div class="strip" bind:this={strip}>
			<svg viewBox="0 0 {span.width} 100" preserveAspectRatio="none" aria-hidden="true">
				{#each axis.ticks.slice(1).filter((v) => v !== VERY_HIGH) as v (v)}
					<line
						class="grid"
						x1="0"
						x2={span.width}
						y1={y(v)}
						y2={y(v)}
						vector-effect="non-scaling-stroke"
					/>
				{/each}
				<path class="area" d={uvArea} />
				<path class="uv" d={uvLine} vector-effect="non-scaling-stroke" />
				{#if axis.top >= VERY_HIGH}
					<line
						class="very-high"
						x1="0"
						x2={span.width}
						y1={y(VERY_HIGH)}
						y2={y(VERY_HIGH)}
						vector-effect="non-scaling-stroke"
					/>
				{/if}
			</svg>
			<div
				class="chosen"
				class:dragging={drag?.grab === 'window'}
				style:left={at(start)}
				style:width={at(span.lo + duration)}
				role="slider"
				tabindex="0"
				aria-label={m.calc_window_move()}
				aria-valuemin={0}
				aria-valuemax={DAY - duration}
				aria-valuenow={start}
				aria-valuetext="{clock(start)} → {clock(end)}"
				onpointerdown={(e) => onGrab(e, 'window')}
				onpointermove={onDrag}
				onpointerup={endDrag}
				onpointercancel={endDrag}
				onkeydown={(e) => onKey(e, 'window')}
			></div>
			<!-- The window's edges are its handles: a line, and a tab under the axis with the time
			     it sets. Pinned to an end of the strip, the edge that can still move stays on top. -->
			{#each [{ grab: 'start' as const, min: start, label: m.calc_window_from() }, { grab: 'end' as const, min: end, label: m.calc_window_until() }] as edge (edge.grab)}
				<div
					class="edge"
					class:active={drag?.grab === edge.grab}
					class:from={edge.grab === 'start'}
					class:free={edge.grab === 'start'
						? end >= Math.min(span.hi, DAY - STEP)
						: start <= span.lo}
					style:left={at(edge.min)}
					role="slider"
					tabindex="0"
					aria-label={edge.label}
					aria-valuemin={edge.grab === 'start' ? 0 : start + STEP}
					aria-valuemax={edge.grab === 'start' ? end - STEP : DAY - STEP}
					aria-valuenow={edge.min}
					aria-valuetext={clock(edge.min)}
					onpointerdown={(e) => onGrab(e, edge.grab)}
					onpointermove={onDrag}
					onpointerup={endDrag}
					onpointercancel={endDrag}
					onkeydown={(e) => onKey(e, edge.grab)}
				>
					<span class="tab" aria-hidden="true">{clock(edge.min)}</span>
				</div>
			{/each}
			<div class="ticks" aria-hidden="true">
				{#each ticks as t (t)}
					<span style:left={at(t)}>{t / 60}</span>
				{/each}
			</div>
		</div>
	</div>

	{#if veryHighTimes}
		<p class="very-high-note">
			<span class="dash" aria-hidden="true"></span>
			<span>{m.calc_window_very_high({ level: VERY_HIGH, times: veryHighTimes })}</span>
		</p>
	{/if}

	<div class="ends">
		<fieldset class="inline">
			<legend class="label">{m.calc_window_from()}</legend>
			<div class="selects">
				<select
					aria-label="{m.calc_window_from()}: {m.calc_hour()}"
					bind:value={() => Math.floor(start / 60), (h) => setStart(h * 60 + (start % 60))}
				>
					{#each HOURS as h (h)}
						<option value={h}>{pad(h)}</option>
					{/each}
				</select>
				<span aria-hidden="true">:</span>
				<select
					aria-label="{m.calc_window_from()}: {m.calc_minute()}"
					bind:value={() => start % 60, (mi) => setStart(start - (start % 60) + mi)}
				>
					{#each MINUTES as mi (mi)}
						<option value={mi}>{pad(mi)}</option>
					{/each}
				</select>
			</div>
		</fieldset>
		<!-- Times before From are off in Until's dropdowns: to go earlier, move From first. -->
		<fieldset class="inline">
			<legend class="label">{m.calc_window_until()}</legend>
			<div class="selects">
				<select
					aria-label="{m.calc_window_until()}: {m.calc_hour()}"
					bind:value={
						() => Math.floor(end / 60), (h) => moveEnd(Math.min(DAY - STEP, h * 60 + (end % 60)))
					}
				>
					{#each HOURS as h (h)}
						<option value={h} disabled={h < Math.floor(start / 60)}>{pad(h)}</option>
					{/each}
				</select>
				<span aria-hidden="true">:</span>
				<select
					aria-label="{m.calc_window_until()}: {m.calc_minute()}"
					bind:value={() => end % 60, (mi) => moveEnd(end - (end % 60) + mi)}
				>
					{#each MINUTES as mi (mi)}
						<option value={mi} disabled={end - (end % 60) + mi <= start}>{pad(mi)}</option>
					{/each}
				</select>
			</div>
		</fieldset>
	</div>

	<p class="summary">
		<strong>{clock(start)} → {clock(end)}</strong>
		· {m.calc_window_length({ length: lengthLabel(duration) })}
	</p>
</div>

<style>
	.window {
		display: grid;
		gap: var(--space-2);
	}

	/* The plot (6rem), then the hour numbers, where the time tabs sit over them. */
	.strip {
		position: relative;
		height: 8rem;
	}

	svg,
	.chosen {
		position: absolute;
		top: 0;
		height: 6rem;
	}

	svg {
		left: 0;
		width: 100%;
		display: block;
		border-radius: calc(var(--radius) / 2);
		background: light-dark(#fff1dc, #2a2118);
	}

	.uv {
		fill: none;
		stroke: var(--color-uv);
		stroke-width: 2;
	}

	.area {
		fill: var(--color-uv);
		opacity: 0.2;
	}

	.chosen {
		background: light-dark(#fb8e3a40, #ffa64d33);
		border-inline: 3px solid var(--color-accent);
		cursor: grab;
		touch-action: none;
	}

	.chosen.dragging {
		cursor: grabbing;
	}

	/* An edge: a 44px-wide grab zone (WCAG 2.5.5) around a thin line, ending in the time tab. */
	.edge {
		position: absolute;
		top: 0;
		z-index: 1;
		width: 2.75rem;
		height: calc(6rem + 1.75rem);
		margin-inline-start: -1.375rem;
		cursor: ew-resize;
		touch-action: none;
	}

	/*
	 * Where the two edges overlap, the one being handled comes on top: held, then hovered, then
	 * keyboard-focused, then the edge the window is pinned against yields to the free one (it could
	 * only push into it), then the last one clicked. Otherwise From: edges only meet when the
	 * window is short, so its tab covers Until's hour, which is From's or the next one, and
	 * not the minutes, which tell the two apart.
	 */
	.edge.from {
		z-index: 2;
	}

	.edge:focus {
		z-index: 3;
	}

	.edge.free {
		z-index: 4;
	}

	.edge:focus-visible {
		z-index: 5;
	}

	.edge:hover {
		z-index: 6;
	}

	.edge.active {
		z-index: 7;
	}

	.edge::before {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 2px;
		height: 6rem;
		transform: translateX(-50%);
		background: var(--color-accent);
		pointer-events: none;
	}

	/* The time it sets, under the axis, pointing up at its edge. */
	.tab {
		position: absolute;
		top: calc(6rem + 0.3rem);
		left: 50%;
		transform: translateX(-50%);
		padding: 0 0.375rem;
		border: 2px solid var(--color-accent);
		border-radius: 0.375rem;
		background: var(--color-surface);
		color: var(--color-text);
		font-size: var(--text-sm);
		line-height: 1.3;
		white-space: nowrap;
		pointer-events: none;
	}

	.tab::before {
		content: '';
		position: absolute;
		bottom: 100%;
		left: 50%;
		transform: translateX(-50%);
		border: 0.3rem solid transparent;
		border-top: 0;
		border-bottom-color: var(--color-accent);
	}

	/* Hovered, held or focused: the line widens and the tab fills with orange. */
	.edge:is(:hover, .active, :focus-visible)::before {
		width: 4px;
	}

	.edge:is(:hover, .active, :focus-visible) .tab {
		background: var(--color-accent);
		color: var(--color-accent-text);
	}

	.edge:focus-visible {
		outline: none;
	}

	.ticks {
		position: absolute;
		inset: calc(6rem + 0.35rem) 0 auto;
		height: 1.25rem;
		pointer-events: none;
		font-size: var(--text-sm);
		color: var(--color-muted);
	}

	.ticks span {
		position: absolute;
		transform: translateX(-50%);
	}

	.axis-title {
		margin: 0;
		font-size: var(--text-sm);
		line-height: var(--leading-tight);
		color: var(--color-muted);
	}

	/* The UV values on the left, then the day strip. */
	.chart {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: var(--space-2);
	}

	/* As tall as the plot (the strip's svg), so each value sits on its grid line. */
	.y-axis {
		position: relative;
		height: 6rem;
		min-width: 1ch;
		font-size: var(--text-sm);
		line-height: 1;
		color: var(--color-muted);
		text-align: end;
	}

	.y-axis span {
		position: absolute;
		right: 0;
		transform: translateY(-50%);
	}

	.grid {
		stroke: var(--color-border);
		stroke-width: 1;
	}

	/* The WHO's "very high" level: the site's warning red, dashed, so it can't pass for a grid
	   line or for the violet UV curve. */
	line.very-high {
		stroke: var(--color-warning);
		stroke-width: 2;
		stroke-dasharray: 6 4;
	}

	.y-axis .very-high {
		color: var(--color-warning);
		font-weight: 700;
	}

	.very-high-note {
		display: flex;
		align-items: baseline;
		gap: var(--space-2);
		margin: 0;
		font-size: var(--text-sm);
		line-height: var(--leading-snug);
	}

	.dash {
		flex: none;
		width: 1.25rem;
		/* Same dashes as the line: 6 on, 4 off. */
		border-top: 2px dashed var(--color-warning);
		transform: translateY(-0.25em);
	}

	.ends {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
		gap: var(--space-3);
	}

	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}

	.label {
		padding: 0;
		font-weight: 600;
	}

	.selects {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.selects select {
		width: 5rem;
	}

	.summary {
		margin: 0;
	}

	.summary strong {
		color: var(--color-accent-ink);
		font-weight: 400;
		font-size: var(--text-lg);
	}
</style>
