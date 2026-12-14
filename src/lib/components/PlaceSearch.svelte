<script lang="ts">
	import { onMount } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { searchPlaces, type Place } from '#lib/services/geocoding.js';

	let {
		onselect,
		focusOnMount = false
	}: {
		onselect: (place: Place) => void;
		/** Put the cursor in the box as soon as it appears (after the user asked to change place). */
		focusOnMount?: boolean;
	} = $props();

	let input = $state<HTMLInputElement>();
	onMount(() => {
		if (focusOnMount) input?.focus();
	});

	let query = $state('');
	let results = $state<Place[]>([]);
	let status = $state<'idle' | 'searching' | 'done' | 'error'>('idle');

	// Search 300 ms after typing stops; a newer query cancels the request still in flight.
	$effect(() => {
		const q = query.trim();
		if (q.length < 2) {
			results = [];
			status = 'idle';
			return;
		}
		const controller = new AbortController();
		const timer = setTimeout(() => {
			status = 'searching';
			searchPlaces(q, getLocale(), controller.signal)
				.then((found) => {
					results = found;
					status = 'done';
				})
				.catch((error: unknown) => {
					if (!controller.signal.aborted) {
						console.warn(error);
						status = 'error';
					}
				});
		}, 300);
		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});

	function choose(place: Place) {
		onselect(place);
		query = '';
	}
</script>

<div class="search">
	<label for="place-search">{m.calc_place_search()}</label>
	<input
		bind:this={input}
		id="place-search"
		type="search"
		autocomplete="off"
		placeholder={m.calc_place_search_hint()}
		bind:value={query}
	/>

	<p class="status" role="status">
		{#if status === 'searching'}
			{m.calc_place_searching()}
		{:else if status === 'error'}
			{m.calc_place_error()}
		{:else if status === 'done'}
			{results.length ? m.calc_place_results({ count: results.length }) : m.calc_place_no_results()}
		{/if}
	</p>

	{#if results.length}
		<ul class="results">
			{#each results as place (`${place.latitude},${place.longitude}`)}
				<li>
					<button type="button" onclick={() => choose(place)}>
						<strong>{place.name}</strong>
						{#if place.detail}<span>{place.detail}</span>{/if}
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.search {
		display: grid;
		gap: var(--space-1);
	}

	.status {
		min-height: 1.5em;
		margin: 0;
		font-size: var(--text-sm);
		color: var(--color-muted);
	}

	.status:empty {
		min-height: 0;
	}

	.results {
		display: grid;
		gap: var(--space-1);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.results button {
		display: flex;
		flex-wrap: wrap;
		gap: 0 var(--space-2);
		width: 100%;
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: calc(var(--radius) / 2);
		background: var(--color-surface);
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.results button:hover {
		border-color: var(--color-accent);
	}

	.results span {
		color: var(--color-muted);
	}
</style>
