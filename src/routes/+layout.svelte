<script lang="ts">
	import '#lib/styles/tokens.css';
	import type { Path } from '$app/types';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import {
		deLocalizeHref,
		getLocale,
		locales,
		localizeHref,
		type Locale
	} from '#lib/paraglide/runtime.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const href = (path: string, locale?: Locale) => resolve(localizeHref(path, { locale }) as Path);
	const languageName: Record<Locale, () => string> = { en: m.language_en, es: m.language_es };

	const nav = [
		{ path: '/', label: m.nav_calculator },
		{ path: '/methodology/', label: m.nav_methodology },
		{ path: '/about/', label: m.nav_about }
	];
</script>

<svelte:head>
	<!-- The fonts are needed for the first paint: fetch them with the CSS, not after it.
	     crossorigin is required for fonts, even from the same origin, or the preload is fetched
	     twice. The heavy one is for bold text: headings, labels and the logo. -->
	<link
		rel="preload"
		href="/fonts/jersey-20-v4-latin-regular.woff2"
		as="font"
		type="font/woff2"
		crossorigin="anonymous"
	/>
	<link
		rel="preload"
		href="/fonts/jersey-20-v4-farmd-heavy-v1.woff2"
		as="font"
		type="font/woff2"
		crossorigin="anonymous"
	/>
	<!-- Icons served from static/ at the site root. favicon.svg (scripts/icons.sh) changes with
	     the browser's theme; browsers that don't take SVG favicons use the PNG or the ICO
	     (realfavicongenerator.net). -->
	<link rel="icon" type="image/png" href="/favicon-96x96.png" sizes="96x96" />
	<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
	<link rel="shortcut icon" href="/favicon.ico" />
	<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
	<!-- One manifest per language, so the installed app opens in the language it was installed from. -->
	<link rel="manifest" href={getLocale() === 'es' ? '/site.es.webmanifest' : '/site.webmanifest'} />
	<!-- theme-color comes from ThemeToggle, which knows the theme in effect. -->
</svelte:head>

<a class="skip-link sr-only" href="#main">{m.skip_to_content()}</a>

<!--
	The header's bottom border is a horizon: the page tabs stand on it, and the current
	page's tab has a pixel sun rising from it, in the logo's pixel-art style.
-->
<header class="site-header">
	<div class="bar">
		<a class="brand" href={href('/')}>
			<!-- Decorative: the text beside it names the link. -->
			<img src="/logo-mark.png" alt="" width="36" height="36" />
			{m.site_name()}
		</a>

		<nav class="pages" aria-label={m.nav_label()}>
			<ul>
				{#each nav as item (item.path)}
					<li>
						<a
							href={href(item.path)}
							aria-current={href(item.path) === page.url.pathname ? 'page' : undefined}
						>
							{item.label()}
						</a>
					</li>
				{/each}
			</ul>
		</nav>

		<div class="tools">
			<nav class="languages" aria-label={m.language_label()}>
				<ul>
					{#each locales as locale (locale)}
						<li>
							<!-- Shows the code; the full name follows for screen readers, after the
							     code so the spoken name still contains the visible one. -->
							<a
								href={href(deLocalizeHref(page.url.pathname), locale)}
								hreflang={locale}
								lang={locale}
								aria-current={locale === getLocale() ? 'true' : undefined}
								data-sveltekit-reload
							>
								{locale.toUpperCase()}<span class="sr-only">, {languageName[locale]()}</span>
							</a>
						</li>
					{/each}
				</ul>
			</nav>

			<ThemeToggle />
		</div>
	</div>
</header>

<main id="main">
	{@render children()}
</main>

<footer class="site-footer">
	<p>{m.footer_disclaimer()} {m.footer_skin()}</p>
	<p>
		{m.footer_attribution()}
		<a href="https://open-meteo.com/" rel="noopener">Open-Meteo.com</a>.
		{m.calc_place_privacy()}
	</p>
</footer>

<style>
	.skip-link:focus {
		position: fixed;
		top: var(--space-2);
		left: var(--space-2);
		width: auto;
		height: auto;
		padding: var(--space-2) var(--space-3);
		clip-path: none;
		background: var(--color-accent);
		color: var(--color-accent-text);
		z-index: 10;
	}

	.site-header {
		border-bottom: 1px solid var(--color-border);
	}

	/* Lined up with the page content below. Narrow: brand and tools, then the tabs. */
	.bar {
		display: grid;
		grid-template-columns: 1fr auto;
		grid-template-areas:
			'brand tools'
			'pages pages';
		align-items: center;
		column-gap: var(--space-5);
		max-width: var(--page-width);
		margin: 0 auto;
		padding: 0 var(--space-4);
	}

	/* Wide: one row, the tabs right after the brand. */
	@media (min-width: 46rem) {
		.bar {
			grid-template-columns: auto 1fr auto;
			grid-template-areas: 'brand pages tools';
		}
	}

	ul {
		display: flex;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.brand {
		grid-area: brand;
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		justify-self: start;
		padding-block: var(--space-3);
		font-weight: 800;
		font-size: var(--text-lg);
		text-decoration: none;
		color: var(--color-text);
	}

	.brand img {
		display: block;
	}

	/* Page tabs: they reach down to the horizon, so their marker can sit on it. */
	.pages {
		grid-area: pages;
		align-self: stretch;
	}

	.pages ul {
		height: 100%;
		/* The first tab's text lines up with the brand on narrow screens. */
		margin-inline: calc(-1 * var(--space-2));
	}

	.pages a {
		position: relative;
		display: flex;
		align-items: center;
		height: 100%;
		padding: var(--space-2) var(--space-2) var(--space-3);
		color: var(--color-muted);
		font-size: var(--text-sm);
		font-weight: 600;
		text-decoration: none;
		white-space: nowrap;
	}

	@media (min-width: 46rem) {
		.pages a {
			padding: var(--space-3);
			font-size: var(--text-base);
		}
	}

	.pages a:hover,
	.pages a[aria-current='page'] {
		color: var(--color-text);
	}

	/*
	 * The marker: a pixel sun rising from the horizon, three 2px steps over the header's
	 * bottom border. Faint on hover, sun orange on the current page.
	 */
	.pages a::after {
		content: '';
		position: absolute;
		right: var(--space-2);
		bottom: -1px;
		left: var(--space-2);
		height: 6px;
		clip-path: polygon(
			4px 0,
			calc(100% - 4px) 0,
			calc(100% - 4px) 2px,
			calc(100% - 2px) 2px,
			calc(100% - 2px) 4px,
			100% 4px,
			100% 100%,
			0 100%,
			0 4px,
			2px 4px,
			2px 2px,
			4px 2px
		);
	}

	@media (min-width: 46rem) {
		.pages a::after {
			right: var(--space-3);
			left: var(--space-3);
		}
	}

	.pages a:hover::after {
		background: var(--color-border);
	}

	.pages a[aria-current='page']::after {
		background: var(--color-accent);
	}

	/* High-contrast mode drops backgrounds: mark the current page and language in system colours. */
	@media (forced-colors: active) {
		.pages a[aria-current='page']::after {
			forced-color-adjust: none;
			background: CanvasText;
		}

		.languages a[aria-current] {
			forced-color-adjust: none;
			background: Highlight;
			color: HighlightText;
		}
	}

	.tools {
		grid-area: tools;
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	/* Languages: a two-way switch, the current one filled like the calculator's pills. */
	/* As tall as the theme button beside it. */
	.languages ul {
		height: 2.5rem;
		padding: 3px;
		border: 1px solid var(--color-border);
		border-radius: 999px;
	}

	.languages a {
		display: flex;
		align-items: center;
		height: 100%;
		padding: 0 0.75rem;
		border-radius: 999px;
		color: var(--color-muted);
		font-size: var(--text-sm);
		font-weight: 700;
		line-height: var(--leading-tight);
		text-decoration: none;
	}

	.languages a:hover {
		color: var(--color-text);
	}

	.languages a[aria-current] {
		background: var(--color-accent);
		color: var(--color-accent-text);
	}

	main {
		max-width: var(--page-width);
		margin: 0 auto;
		padding: var(--space-5) var(--space-4);
	}

	.site-footer {
		max-width: var(--page-width);
		margin: 0 auto;
		padding: var(--space-4);
		border-top: 1px solid var(--color-border);
		color: var(--color-muted);
		font-size: var(--text-sm);
	}

	/* Small print gets a reading width too: about 85 characters a line. */
	.site-footer p {
		max-width: var(--content-width);
	}
</style>
