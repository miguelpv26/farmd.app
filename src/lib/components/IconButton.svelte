<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { BUTTON_ICONS } from '#lib/pixel.js';

	/**
	 * The site's secondary action button: an outlined pill with a pixel icon before its label,
	 * filled with the accent on hover. Share, Change and Save all use it, so they always match.
	 */
	let {
		icon,
		type = 'button',
		children,
		...rest
	}: Omit<HTMLButtonAttributes, 'class'> & {
		icon: keyof typeof BUTTON_ICONS;
		children: Snippet;
	} = $props();

	const runs = $derived(BUTTON_ICONS[icon]);
	const width = $derived(Math.max(...runs.map((r) => r.x + r.w)));
	const height = $derived(Math.max(...runs.map((r) => r.y)) + 1);
</script>

<button {type} class="icon-button" {...rest}>
	<!-- At 2×, so every sprite pixel stays square and sharp. -->
	<svg
		viewBox="0 0 {width} {height}"
		width={width * 2}
		height={height * 2}
		shape-rendering="crispEdges"
		aria-hidden="true"
	>
		{#each runs as run, i (i)}
			<rect x={run.x} y={run.y} width={run.w} height="1" fill={run.color} />
		{/each}
	</svg>
	{@render children()}
</button>

<style>
	.icon-button {
		display: inline-flex;
		flex: none;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		padding: var(--space-1) var(--space-3);
		border: 1px solid var(--color-accent);
		border-radius: 999px;
		background: none;
		color: var(--color-accent-ink);
		font: inherit;
		font-weight: 600;
		white-space: nowrap;
		cursor: pointer;
	}

	.icon-button:hover:not(:disabled) {
		background: var(--color-accent);
		color: var(--color-accent-text);
	}

	.icon-button:disabled {
		cursor: not-allowed;
		opacity: 0.5;
	}

	svg {
		flex: none;
	}
</style>
