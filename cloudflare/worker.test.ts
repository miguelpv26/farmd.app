import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { chooseLocale, redirectToLocale } from './worker.js';

describe('chooseLocale', () => {
	it.each([
		['es-ES,es;q=0.9,en;q=0.8', 'es'],
		['ca', 'es'],
		['eu-ES', 'es'],
		['gl', 'es'],
		['en-GB,en;q=0.9,es;q=0.8', 'en'],
		['fr-FR', 'en'],
		['', 'en'],
		[null, 'en']
	] as const)('%s → %s', (header, expected) => {
		expect(chooseLocale(header)).toBe(expected);
	});

	it('only looks at the first preference', () => {
		expect(chooseLocale('en-US,es;q=0.9')).toBe('en');
	});
});

describe('redirectToLocale', () => {
	it('302s to the locale home, unindexed and cached per language', () => {
		const response = redirectToLocale(
			new Request('https://farmd.example/', { headers: { 'Accept-Language': 'es-ES' } })
		);
		expect(response.status).toBe(302);
		expect(response.headers.get('Location')).toBe('https://farmd.example/es/');
		expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
		expect(response.headers.get('Vary')).toBe('Accept-Language');
	});
});

describe('worker fetch', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('redirects the root', async () => {
		const fetchSpy = vi.fn();
		vi.stubGlobal('fetch', fetchSpy);
		const response = await worker.fetch(
			new Request('https://farmd.example/', { headers: { 'Accept-Language': 'en-GB' } })
		);
		expect(response.headers.get('Location')).toBe('https://farmd.example/en/');
		expect(fetchSpy).not.toHaveBeenCalled();
	});

	it('passes every other path through to the site', async () => {
		const upstream = new Response('page');
		const fetchSpy = vi.fn().mockResolvedValue(upstream);
		vi.stubGlobal('fetch', fetchSpy);
		const request = new Request('https://farmd.example/es/methodology/');
		const response = await worker.fetch(request);
		expect(fetchSpy).toHaveBeenCalledWith(request);
		expect(response).toBe(upstream);
	});
});
