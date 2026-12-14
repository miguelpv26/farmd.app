<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import {
		CARD_FILE_NAME,
		CARD_HEIGHT,
		CARD_WIDTH,
		SITE_URL,
		SHARE_FONT,
		drawShareCard,
		type ShareCard
	} from '#lib/share.js';
	import type { SkyKind } from '#lib/sky.js';
	import type { Surface } from '#lib/vitd-core/types.js';
	import IconButton from './IconButton.svelte';

	interface Props {
		/** Formatted low and high ends of the IU range. */
		low: string;
		high: string;
		/** Formatted session length: "45 min", "4 h 30 min". */
		length: string;
		/** The range against the daily adequate intake, as the result shows it: "77%–178%" or "2.1–4.8×". */
		daily: string;
		/** Whether daily is a multiple ("2.1–4.8×") rather than a percentage. */
		dailyTimes: boolean;
		/** The place's name, or null for an unnamed spot (never shared as coordinates). */
		place: string | null;
		/** Formatted date of the session. */
		date: string;
		/** The sky the result was worked out for: the forecast's or the one picked. */
		sky: SkyKind;
		surface: Surface;
	}

	let { low, high, length, daily, dailyTimes, place, date, sky, surface }: Props = $props();

	/** The text's emoji follows the card's sky icon. */
	const SKY_EMOJI: Record<SkyKind, string> = {
		clear: '☀️',
		mostlyClear: '🌤️',
		partlyCloudy: '⛅',
		mostlyCloudy: '🌥️',
		overcast: '☁️',
		fog: '🌫️',
		drizzle: '🌧️',
		rain: '🌧️',
		heavyRain: '🌧️',
		freezingRain: '🌧️',
		showers: '🌦️',
		snow: '🌨️',
		heavySnow: '🌨️',
		snowShowers: '🌨️',
		thunderstorm: '⛈️',
		hail: '⛈️'
	};

	let dialog = $state<HTMLDialogElement>();
	let canvas = $state<HTMLCanvasElement>();
	/** Off until asked: a shared image is out of the person's hands. */
	let includePlace = $state(false);
	let canShareFiles = $state(false);
	let status = $state<{ text: string; error: boolean } | null>(null);

	const withPlace = $derived(includePlace && place !== null);
	/** "77%–178% of the daily intake", on the card and in brackets in the text. */
	const dailyPhrase = $derived(
		dailyTimes
			? m.share_card_daily_times({ range: daily })
			: m.share_card_daily_percent({ range: daily })
	);
	const text = $derived(
		(withPlace
			? m.share_text_place({ low, high, daily: dailyPhrase, length, place: place! })
			: m.share_text({ low, high, daily: dailyPhrase, length })) + ` ${SKY_EMOJI[sky]} ${SITE_URL}`
	);
	const card: ShareCard = $derived({
		lead: m.share_card_lead(),
		amount: `${low}–${high}`,
		unit: m.share_card_unit(),
		time: m.share_card_time({ length }),
		daily: dailyPhrase,
		where: withPlace ? m.share_card_where({ place: place!, date }) : date,
		sky,
		surface
	});

	// Redraws whenever the words change while the dialog is open. A canvas doesn't redraw when
	// a font arrives, so if the site's font is still loading the card is drawn again after it.
	$effect(() => {
		const ctx = canvas?.getContext('2d');
		if (!ctx) return;
		const current = card;
		drawShareCard(ctx, current);
		if (document.fonts.check(SHARE_FONT)) return;
		let stale = false;
		document.fonts
			.load(SHARE_FONT)
			.then(() => stale || drawShareCard(ctx, current))
			.catch(() => {});
		return () => (stale = true);
	});

	function open() {
		status = null;
		canShareFiles = probeFileSharing();
		dialog?.showModal();
	}

	/** Whether the browser can hand an image to the system share sheet (mostly phones). */
	function probeFileSharing(): boolean {
		if (typeof navigator.canShare !== 'function') return false;
		const probe = new File([new Uint8Array(1)], CARD_FILE_NAME, { type: 'image/png' });
		try {
			return navigator.canShare({ files: [probe] });
		} catch {
			return false;
		}
	}

	function image(): Promise<Blob> {
		return new Promise((resolve, reject) => {
			if (!canvas) return reject(new Error('No canvas'));
			canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No image'))), 'image/png');
		});
	}

	async function share() {
		status = null;
		try {
			const file = new File([await image()], CARD_FILE_NAME, { type: 'image/png' });
			await navigator.share({ files: [file], text });
		} catch (error) {
			// Closing the share sheet is not a failure.
			if (error instanceof DOMException && error.name === 'AbortError') return;
			status = { text: m.share_failed(), error: true };
		}
	}

	async function save() {
		status = null;
		try {
			const url = URL.createObjectURL(await image());
			const link = document.createElement('a');
			link.href = url;
			link.download = CARD_FILE_NAME;
			link.click();
			setTimeout(() => URL.revokeObjectURL(url), 10_000);
		} catch {
			status = { text: m.share_failed(), error: true };
		}
	}

	async function copy() {
		try {
			await navigator.clipboard.writeText(text);
			status = { text: m.share_copied(), error: false };
		} catch {
			status = { text: m.share_copy_failed(), error: true };
		}
	}

	/** A click on the backdrop lands on the dialog itself, outside its box. */
	function onDialogClick(event: MouseEvent) {
		if (event.target === dialog) dialog.close();
	}
</script>

<IconButton icon="share" onclick={open}>{m.share_open()}</IconButton>

<dialog bind:this={dialog} aria-labelledby="share-heading" onclick={onDialogClick}>
	<div class="box">
		<div class="head">
			<h2 id="share-heading">{m.share_heading()}</h2>
			<button type="button" class="close" onclick={() => dialog?.close()}>
				<span aria-hidden="true">×</span>
				<span class="sr-only">{m.share_close()}</span>
			</button>
		</div>

		<canvas bind:this={canvas} width={CARD_WIDTH} height={CARD_HEIGHT} aria-hidden="true"></canvas>
		<!-- The text below says what the image shows, for screen readers too. -->

		<p class="text">{text}</p>

		{#if place !== null}
			<label class="place">
				<input type="checkbox" bind:checked={includePlace} />
				{m.share_include_place({ place })}
			</label>
		{/if}

		<div class="actions">
			{#if canShareFiles}
				<button type="button" class="primary" onclick={share}>{m.share_send()}</button>
			{/if}
			<button type="button" class={canShareFiles ? 'secondary' : 'primary'} onclick={save}>
				{m.share_save()}
			</button>
			<button type="button" class="secondary" onclick={copy}>{m.share_copy()}</button>
		</div>

		<p class="status" class:error={status?.error} role="status">{status?.text ?? ''}</p>
	</div>
</dialog>

<style>
	button {
		font: inherit;
		cursor: pointer;
	}

	dialog {
		width: min(26rem, calc(100vw - 2 * var(--space-3)));
		max-height: calc(100dvh - 2 * var(--space-3));
		/* Scrolling past the dialog's own end doesn't carry on to the page. */
		overscroll-behavior: contain;
		padding: 0;
		border: 2px solid var(--color-accent);
		border-radius: var(--radius);
		background: var(--color-surface);
		color: var(--color-text);
	}

	dialog::backdrop {
		background: rgb(15 9 3 / 0.6);
	}

	.box {
		display: grid;
		gap: var(--space-3);
		padding: var(--space-4);
	}

	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
	}

	h2 {
		margin: 0;
		font-size: var(--text-lg);
	}

	.close {
		width: 2.5rem;
		height: 2.5rem;
		border: 1px solid var(--color-border);
		border-radius: 50%;
		background: none;
		color: inherit;
		font-size: var(--text-lg);
		line-height: 1;
	}

	/* The card itself is the preview, scaled down to fit and keeping its 4:5 shape. */
	canvas {
		display: block;
		justify-self: center;
		width: auto;
		height: auto;
		max-width: 100%;
		max-height: 50dvh;
		border-radius: calc(var(--radius) / 2);
	}

	.text {
		margin: 0;
		color: var(--color-muted);
		user-select: all;
	}

	.place {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.primary,
	.secondary {
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-accent);
		border-radius: calc(var(--radius) / 2);
		font-weight: 600;
	}

	.primary {
		background: var(--color-accent);
		color: var(--color-accent-text);
	}

	.secondary {
		background: none;
		color: var(--color-accent-ink);
	}

	.status {
		margin: 0;
		min-height: 1.6em;
	}

	.status.error {
		color: var(--color-warning);
	}
</style>
