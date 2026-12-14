<script lang="ts">
	import Calculator from '#lib/components/Calculator.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { m } from '#lib/paraglide/messages.js';
</script>

<Seo title={m.home_title()} description={m.home_description()} keywords={m.home_keywords()} />

<header class="intro">
	<h1>{m.home_heading()}</h1>
	<p class="lead">{m.home_intro()}</p>
</header>

<noscript><p class="noscript">{m.calc_noscript()}</p></noscript>

<Calculator />

<style>
	.intro {
		margin-bottom: var(--space-5);
	}

	h1 {
		margin-top: 0;
	}

	.lead {
		max-width: 28em; /* about 65 characters a line at its own size */
		line-height: var(--leading-snug);
		color: var(--color-muted);
	}

	/* One step up from the body where there's room; body size on phones. */
	@media (min-width: 40rem) {
		.lead {
			font-size: var(--text-lg);
		}
	}

	.noscript {
		padding: var(--space-3);
		border: 1px solid var(--color-warning);
		border-radius: var(--radius);
		color: var(--color-warning);
	}
</style>
