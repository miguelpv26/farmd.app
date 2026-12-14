<!--
	A page's search and sharing metadata, modelled on miguelpv.dev's heads: description,
	canonical URL, the page in the other language (hreflang), Open Graph and Twitter cards,
	and schema.org structured data. Every page renders one, with its own title and description.
-->
<script lang="ts">
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import {
		deLocalizeHref,
		getLocale,
		locales,
		localizeHref,
		type Locale
	} from '#lib/paraglide/runtime.js';

	interface Props {
		title: string;
		description: string;
		/** Only the home page has keywords, as on miguelpv.dev. */
		keywords?: string;
		/** This page's name in the breadcrumb under Home; leave out on the home page. */
		crumb?: string;
	}

	let { title, description, keywords, crumb }: Props = $props();

	/** Also in scripts/deploy.js, for the sitemap. */
	const SITE_ORIGIN = 'https://farmd.app';
	const AUTHOR = 'Miguel Payá Vañó';
	/** The same id as on miguelpv.dev, so search engines see one person across both sites. */
	const PERSON_ID = 'https://miguelpv.dev/#person';
	const OG_LOCALE: Record<Locale, string> = { en: 'en_US', es: 'es_ES' };

	const locale = getLocale();
	const urlIn = (path: string, l: Locale) => SITE_ORIGIN + localizeHref(path, { locale: l });

	const path = $derived(deLocalizeHref(page.url.pathname));
	const url = $derived(urlIn(path, locale));
	const homeUrl = urlIn('/', locale);
	const image = `${SITE_ORIGIN}/og-image${locale === 'es' ? '.es' : ''}.png`;

	const structuredData = $derived({
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'WebSite',
				'@id': `${SITE_ORIGIN}/#website`,
				url: `${SITE_ORIGIN}/`,
				name: m.site_name(),
				alternateName: m.home_title(),
				inLanguage: locale,
				publisher: { '@id': PERSON_ID }
			},
			{
				'@type': 'WebPage',
				'@id': `${url}#webpage`,
				url,
				name: title,
				description,
				isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
				about: { '@id': `${SITE_ORIGIN}/#app` },
				primaryImageOfPage: image,
				inLanguage: locale,
				...(crumb && { breadcrumb: { '@id': `${url}#breadcrumb` } })
			},
			...(crumb
				? [
						{
							'@type': 'BreadcrumbList',
							'@id': `${url}#breadcrumb`,
							itemListElement: [
								{ '@type': 'ListItem', position: 1, name: m.nav_home(), item: homeUrl },
								{ '@type': 'ListItem', position: 2, name: crumb, item: url }
							]
						}
					]
				: []),
			{
				'@type': 'WebApplication',
				'@id': `${SITE_ORIGIN}/#app`,
				name: m.site_name(),
				url: homeUrl,
				description: m.home_description(),
				applicationCategory: 'HealthApplication',
				operatingSystem: 'Web',
				isAccessibleForFree: true,
				image: { '@id': `${SITE_ORIGIN}/#logo` },
				author: { '@id': PERSON_ID },
				inLanguage: [...locales]
			},
			{
				'@type': 'ImageObject',
				'@id': `${SITE_ORIGIN}/#logo`,
				url: `${SITE_ORIGIN}/web-app-manifest-512x512.png`,
				contentUrl: `${SITE_ORIGIN}/web-app-manifest-512x512.png`,
				caption: m.site_name(),
				width: '512',
				height: '512'
			},
			{
				'@type': 'Person',
				'@id': PERSON_ID,
				name: AUTHOR,
				url: 'https://miguelpv.dev/'
			}
		]
	});

	// `<` escaped so no text in the data can close the script element early.
	const jsonLd = $derived(JSON.stringify(structuredData).replace(/</g, '\\u003c'));
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	{#if keywords}
		<meta name="keywords" content={keywords} />
	{/if}
	<meta name="author" content={AUTHOR} />
	<meta name="robots" content="index, follow" />
	<link rel="canonical" href={url} />

	{#each locales as l (l)}
		<link rel="alternate" hreflang={l} href={urlIn(path, l)} />
	{/each}
	<link rel="alternate" hreflang="x-default" href={urlIn(path, 'en')} />

	<!-- Google / search engines -->
	<meta itemprop="name" content={title} />
	<meta itemprop="description" content={description} />
	<meta itemprop="image" content={image} />

	<!-- Open Graph (Facebook, LinkedIn, WhatsApp…) -->
	<meta property="og:type" content="website" />
	<meta property="og:locale" content={OG_LOCALE[locale]} />
	{#each locales.filter((l) => l !== locale) as l (l)}
		<meta property="og:locale:alternate" content={OG_LOCALE[l]} />
	{/each}
	<meta property="og:site_name" content={m.site_name()} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={url} />
	<meta property="og:image" content={image} />
	<meta property="og:image:type" content="image/png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content={m.seo_image_alt()} />

	<!-- Twitter / X -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={image} />
	<meta name="twitter:image:alt" content={m.seo_image_alt()} />
	<meta name="twitter:url" content={url} />
	<meta property="twitter:domain" content="farmd.app" />

	<!-- Structured data. Not a script that runs, so the CSP's script-src doesn't apply. -->
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own JSON, with < escaped -->
	{@html `<script type="application/ld+json">${jsonLd}</` + `script>`}
</svelte:head>
