<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
	import { m } from '#lib/paraglide/messages.js';

	const steps: { heading: () => string; body: () => string; extra?: () => string }[] = [
		{ heading: m.methodology_sun_heading, body: m.methodology_sun_body },
		{ heading: m.methodology_uv_heading, body: m.methodology_uv_body },
		{ heading: m.methodology_skin_heading, body: m.methodology_skin_body },
		{
			heading: m.methodology_vitd_heading,
			body: m.methodology_vitd_body,
			extra: m.methodology_vitd_intake
		},
		{ heading: m.methodology_limits_heading, body: m.methodology_limits_body }
	];

	// Citations stay in their original language.
	const sources = [
		'Holick MF (2004). Sunlight and vitamin D for bone health and prevention of autoimmune diseases, cancers, and cardiovascular disease. Am J Clin Nutr 80(6).',
		'Holick MF et al. (1981). Regulation of cutaneous previtamin D3 photosynthesis in man: skin pigment is not an essential regulator. Science 211.',
		'MacLaughlin J, Holick MF (1985). Aging decreases the capacity of human skin to produce vitamin D3. J Clin Invest 76(4).',
		'Madronich S (2007). Analytic formula for the clear-sky UV index. Photochem Photobiol 83(6).',
		'McKenzie RL, Liley JB, Björn LO (2009). UV radiation: balancing risks and benefits. Photochem Photobiol 85(1).',
		'Webb AR, Engelsen O (2006). Calculated ultraviolet exposure levels for a healthy vitamin D status. Photochem Photobiol 82(6).',
		'Wallace AB (1951). The exposure treatment of burns. Lancet 1(6653).',
		'Lund CC, Browder NC (1944). The estimation of areas of burns. Surg Gynecol Obstet 79.',
		'Faurschou A, Wulf HC (2007). The relation between sun protection factor and amount of sunscreen applied in vivo. Br J Dermatol 156(4).',
		'Calbó J, Pagès D, González JA (2005). Empirical studies of cloud effects on UV radiation: a review. Rev Geophys 43(2).',
		'EFSA NDA Panel (2016). Dietary reference values for vitamin D. EFSA Journal 14(10):4547.',
		'EFSA NDA Panel (2023). Scientific opinion on the tolerable upper intake level for vitamin D. EFSA Journal 21(8):8145.',
		'WHO (2002). Global Solar UV Index: a practical guide.',
		'NOAA Global Monitoring Laboratory. Solar calculation details.'
	];
</script>

<Seo
	title={m.methodology_title()}
	description={m.methodology_description()}
	crumb={m.nav_methodology()}
/>

<div class="prose">
	<h1>{m.methodology_heading()}</h1>
	<p>{m.methodology_intro()}</p>

	{#each steps as step (step.heading)}
		<section>
			<h2>{step.heading()}</h2>
			<p>{step.body()}</p>
			{#if step.extra}<p>{step.extra()}</p>{/if}
		</section>
	{/each}

	<section>
		<h2>{m.methodology_sources_heading()}</h2>
		<ul class="sources" lang="en">
			{#each sources as source (source)}
				<li>{source}</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	h2 {
		margin-top: var(--space-5);
		font-size: var(--text-lg);
	}

	.sources {
		padding-left: var(--space-4);
		font-size: var(--text-sm);
		color: var(--color-muted);
	}
</style>
