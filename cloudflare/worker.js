// @ts-check
// Cloudflare Worker for farmd.app, mirroring miguelpv.dev's.
// Root-language redirect based on Accept-Language. Every visitor (bots included) gets the
// same treatment: no user-agent cloaking. Everything except `/` falls through to the static
// site on Cloudflare Pages.
//
// Plain JavaScript on purpose: it is deployed by pasting this file into the Worker editor in
// the Cloudflare dashboard. JSDoc types keep it type-checked and it is unit-tested
// (worker.test.ts).

const SPANISH_PREFIXES = ['es', 'ca', 'eu', 'gl']; // Spanish, Catalan/Valencian, Basque, Galician

/**
 * The Accept-Language header is ordered by preference ("es-ES,es;q=0.9,en;q=0.8"),
 * so only its first entry decides; anything after it is a lower-priority fallback.
 *
 * @param {string | null} acceptLanguage
 * @returns {'en' | 'es'}
 */
export function chooseLocale(acceptLanguage) {
	const primary = (acceptLanguage ?? '').split(',')[0]?.trim().toLowerCase().split(';')[0] ?? '';
	return SPANISH_PREFIXES.some((prefix) => primary.startsWith(prefix)) ? 'es' : 'en';
}

/**
 * @param {Request} request
 * @returns {Response}
 */
export function redirectToLocale(request) {
	const url = new URL(request.url);
	const locale = chooseLocale(request.headers.get('Accept-Language'));

	return new Response(null, {
		status: 302,
		headers: {
			Location: `${url.origin}/${locale}/`,
			// The root is only a negotiation endpoint: keep it out of search results.
			'X-Robots-Tag': 'noindex, nofollow',
			// Caches must keep one copy per Accept-Language value.
			Vary: 'Accept-Language',
			// Revalidate every time at the browser; shared caches may serve for 1 hour.
			'Cache-Control': 'public, max-age=0, s-maxage=3600',
			// This response is generated here, so it doesn't get the static `_headers`,
			// and it is often the first response at the origin.
			'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
			'X-Content-Type-Options': 'nosniff',
			'Referrer-Policy': 'strict-origin-when-cross-origin',
			'Cross-Origin-Opener-Policy': 'same-origin',
			// No body, so the policy allows nothing at all.
			'Content-Security-Policy':
				"default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
		}
	});
}

/**
 * @param {Request} request
 * @returns {Promise<Response> | Response}
 */
function handleRequest(request) {
	// Only the root gets special treatment; anything else goes on to Pages.
	if (new URL(request.url).pathname !== '/') return fetch(request);
	return redirectToLocale(request);
}

export default {
	fetch: handleRequest
};
