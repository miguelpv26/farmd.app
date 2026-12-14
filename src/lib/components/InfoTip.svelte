<script lang="ts">
	/**
	 * A small "i" button that shows a note on tap, for disclaimers that would clutter the screen.
	 * The note is a native popover: it opens in the browser's top layer, so no scrolling panel can
	 * clip it or grow a scrollbar, and Escape or a tap elsewhere closes it for free. It is placed
	 * next to the button with fixed coordinates, kept inside the viewport.
	 */
	let {
		text,
		label
	}: {
		text: string;
		/** Accessible name of the button, e.g. "More about this". */
		label: string;
	} = $props();

	const id = $props.id();
	let button = $state<HTMLButtonElement>();
	let note = $state<HTMLElement>();

	const GAP = 6;
	const MARGIN = 8;

	function place(event: ToggleEvent) {
		if (event.newState !== 'open' || !button || !note) return;
		const anchor = button.getBoundingClientRect();
		const { width, height } = note.getBoundingClientRect();
		const left = Math.min(
			Math.max(MARGIN, anchor.left + anchor.width / 2 - width / 2),
			window.innerWidth - width - MARGIN
		);
		// Below the button, or above it when there's no room underneath.
		const below = anchor.bottom + GAP;
		const top = below + height > window.innerHeight - MARGIN ? anchor.top - GAP - height : below;
		note.style.left = `${left}px`;
		note.style.top = `${Math.max(MARGIN, top)}px`;
	}

	/** A fixed note would drift away from its button when anything scrolls: close it instead. */
	function close() {
		if (note?.matches(':popover-open')) note.hidePopover();
	}
</script>

<svelte:window onresize={close} />
<svelte:document onscrollcapture={close} />

<button
	bind:this={button}
	type="button"
	class="info-button"
	aria-label={label}
	popovertarget="{id}-note"
>
	i
</button><span
	bind:this={note}
	id="{id}-note"
	class="note"
	popover="auto"
	role="note"
	ontoggle={place}
>
	{text}
</span>

<style>
	.info-button {
		display: inline-grid;
		place-items: center;
		width: 1.25rem;
		height: 1.25rem;
		margin-inline-start: var(--space-1);
		padding: 0;
		vertical-align: middle;
		border: 1px solid var(--color-muted);
		border-radius: 50%;
		background: none;
		color: var(--color-muted);
		font:
			italic 700 0.75rem/1 Georgia,
			serif;
		cursor: pointer;
	}

	.info-button:hover,
	.info-button:focus-visible {
		border-color: var(--color-accent);
		color: var(--color-accent-ink);
	}

	.note {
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
		text-align: start;
	}
</style>
