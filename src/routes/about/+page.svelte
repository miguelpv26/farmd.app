<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
	import { m } from '#lib/paraglide/messages.js';
</script>

<Seo title={m.about_title()} description={m.about_description()} crumb={m.nav_about()} />

<div class="prose">
	<h1>{m.about_heading()}</h1>

	<section>
		<h2>{m.about_purpose_heading()}</h2>
		<p>{m.about_purpose_body()}</p>
	</section>

	<section>
		<h2>{m.about_privacy_heading()}</h2>
		<p>{m.about_privacy_device()}</p>
		<p>{m.about_privacy_sex()}</p>
		<p>{m.about_privacy_openmeteo()}</p>
		<p><a href="https://open-meteo.com/en/terms" rel="noopener">{m.about_privacy_terms()}</a></p>
		<p>{m.about_privacy_location()}</p>
		<p>
			<a href="https://osmfoundation.org/wiki/Privacy_Policy" rel="noopener">
				{m.about_privacy_osm_terms()}
			</a>
		</p>
		<!-- TODO: link the repository once it is public. -->
		<p>{m.about_privacy_open_source()}</p>
	</section>

	<section>
		<h2>{m.about_attribution_heading()}</h2>
		<p>
			{m.about_attribution_body()}
			<a href="https://open-meteo.com/" rel="noopener">Open-Meteo.com</a> ·
			<a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener license">CC BY 4.0</a>
		</p>
		<p>
			{m.about_attribution_osm()}
			<a href="https://www.openstreetmap.org/copyright" rel="noopener license">
				openstreetmap.org/copyright
			</a>
		</p>
	</section>
</div>

<style>
	h2 {
		margin-top: var(--space-5);
		font-size: var(--text-lg);
	}
</style>
