<script lang="ts">
	import type { SkyKind } from '#lib/sky.js';
	import { weatherLayers } from '#lib/weather-icon.js';

	let {
		kind,
		night = false,
		label,
		size = 32
	}: {
		kind: SkyKind;
		night?: boolean;
		/** Accessible name; leave out when a visible label sits next to the icon. */
		label?: string;
		/** In CSS pixels; keep it a multiple of 16 so every sprite pixel stays square and sharp. */
		size?: number;
	} = $props();

	// The sprites and their layout live in weather-icon.ts, shared with the share card.
	const layers = $derived(weatherLayers(kind, night));
</script>

<svg
	class="weather"
	viewBox="0 0 16 16"
	width={size}
	height={size}
	shape-rendering="crispEdges"
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
>
	{#each layers as [runs, x, y], i (i)}
		<g transform="translate({x} {y})">
			{#each runs as run, j (j)}
				<rect x={run.x} y={run.y} width={run.w} height="1" fill={run.color} />
			{/each}
		</g>
	{/each}
</svg>

<style>
	.weather {
		flex: none;
		overflow: visible;
	}
</style>
