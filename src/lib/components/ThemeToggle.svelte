<script lang="ts" module>
	import { MOON_ROWS, SUN_ROWS, sprite } from '#lib/pixel.js';

	// The forecast icons' sun and moon, in the current colour, drawn at 2× so every pixel
	// stays square. Each shows the theme the button switches to; the stylesheet picks one
	// from the theme in effect, so the right one shows before any script runs.
	const SCALE = 2;

	const ICONS = [
		{ name: 'moon', size: MOON_ROWS.length, runs: sprite(MOON_ROWS, { M: 'currentColor' }) },
		{ name: 'sun', size: SUN_ROWS.length, runs: sprite(SUN_ROWS, { s: 'currentColor' }) }
	];
</script>

<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import {
		THEME_COLOR,
		applyTheme,
		loadTheme,
		saveTheme,
		toggledChoice,
		type Theme
	} from '#lib/theme.js';

	/** The stored choice; null follows the system. Read after hydration: prerendered pages can't know it. */
	let choice = $state<Theme | null>(null);
	let system = $state<Theme>('light');
	const current = $derived(choice ?? system);

	$effect(() => {
		choice = loadTheme();
		const query = matchMedia('(prefers-color-scheme: dark)');
		const update = () => (system = query.matches ? 'dark' : 'light');
		update();
		query.addEventListener('change', update);
		return () => query.removeEventListener('change', update);
	});

	function toggle() {
		choice = toggledChoice(current, system);
		saveTheme(choice);
		applyTheme(choice);
	}

	const label = $derived(current === 'dark' ? m.theme_to_light() : m.theme_to_dark());
</script>

<svelte:head>
	<!-- Browser UI colour: the page background of the theme in effect. -->
	{#if choice}
		<meta name="theme-color" content={THEME_COLOR[choice]} />
	{:else}
		<meta name="theme-color" content={THEME_COLOR.light} media="(prefers-color-scheme: light)" />
		<meta name="theme-color" content={THEME_COLOR.dark} media="(prefers-color-scheme: dark)" />
	{/if}
</svelte:head>

<button class="theme" type="button" aria-label={label} title={label} onclick={toggle}>
	{#each ICONS as { name, size, runs } (name)}
		<svg
			class={name}
			viewBox="0 0 {size} {size}"
			width={size * SCALE}
			height={size * SCALE}
			shape-rendering="crispEdges"
			aria-hidden="true"
		>
			{#each runs as run, i (i)}
				<rect x={run.x} y={run.y} width={run.w} height="1" fill={run.color} />
			{/each}
		</svg>
	{/each}
</button>

<style>
	.theme {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		padding: 0;
		border: 1px solid var(--color-border);
		border-radius: 50%;
		background: transparent;
		color: var(--color-text);
		cursor: pointer;
	}

	.theme:hover {
		border-color: var(--color-accent);
		color: var(--color-accent-ink);
	}

	/* Light in effect: offer the moon. Dark in effect: offer the sun, in sun orange. */
	.sun {
		display: none;
		color: var(--color-accent);
	}

	:global(:root[data-theme='dark']) .moon {
		display: none;
	}

	:global(:root[data-theme='dark']) .sun {
		display: block;
	}

	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .moon {
			display: none;
		}

		:global(:root:not([data-theme='light'])) .sun {
			display: block;
		}
	}
</style>
