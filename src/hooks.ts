import type { Reroute } from '@sveltejs/kit/hooks';
import { deLocalizeUrl, locales } from '#lib/paraglide/runtime.js';

/**
 * Maps a localized page URL (/es/about/) to its route (/about/). Only paths under a locale
 * prefix are touched: SvelteKit's own files (/_app/env.js in dev) and static files keep their
 * path, because deLocalizeUrl also applies trailingSlash 'always' and would turn
 * /_app/env.js into /_app/env.js/, which 404s.
 */
export const reroute: Reroute = ({ url }) => {
	const localized = locales.some(
		(locale) => url.pathname === `/${locale}` || url.pathname.startsWith(`/${locale}/`)
	);
	if (!localized) return;
	return deLocalizeUrl(url).pathname;
};
