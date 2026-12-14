import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';

/** Every page exists once per locale, always with the locale in the URL. */
const LOCALES = ['en', 'es'] as const;
const PAGES = ['/', '/methodology/', '/about/'] as const;

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			// Prerendered pages get a <meta> CSP with hashes of SvelteKit's inline scripts.
			// The only outside hosts the app may ever contact: Open-Meteo's two APIs, and
			// OpenStreetMap's Nominatim to name your own location.
			csp: {
				mode: 'hash',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					'style-src': ['self'],
					// The one inline style attribute allowed: SvelteKit's visually hidden route
					// announcer (<div id="svelte-announcer" style="...">), added after the first
					// client-side navigation. If a SvelteKit update changes that style, the browser
					// console reports the new hash; replace this one with it.
					'style-src-attr': [
						'unsafe-hashes',
						'sha256-S8qMpvofolR8Mpjy4kQvEm7m1q8clzU4dfDH0AmvZjo='
					],
					'img-src': ['self'],
					'font-src': ['self'],
					'connect-src': [
						'self',
						'https://api.open-meteo.com',
						'https://geocoding-api.open-meteo.com',
						'https://nominatim.openstreetmap.org'
					],
					'manifest-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['none'],
					'form-action': ['self']
				}
			},
			prerender: {
				// `/` is not prerendered: on farmd.app it is the language redirect in the Worker
				// (cloudflare/worker.js), elsewhere the static fallback in static/index.html.
				// A new page also needs a line in GROUPS in scripts/deploy.js (sitemap).
				entries: LOCALES.flatMap((locale) =>
					PAGES.map((page) => `/${locale}${page}` as `/${string}`)
				)
			}
		}),

		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			emitTsDeclarations: true,
			// One layout for dev and build. By default they differ (locale-modules in dev, virtual
			// modules in builds) and share this outdir, so a build run while `vite dev` is up
			// rewrote its files to point at modules only the build knows: every page then 500s
			// until dev restarts. This layout is also as small in production as the virtual one.
			outputStructure: 'message-modules',
			// The locale comes only from the URL: no cookie, no localStorage.
			strategy: ['url', 'baseLocale'],
			trailingSlash: 'always',
			urlPatterns: [
				{
					pattern: ':protocol://:domain(.*)::port?/:path(.*)?',
					localized: [
						['es', ':protocol://:domain(.*)::port?/es/:path(.*)?'],
						['en', ':protocol://:domain(.*)::port?/en/:path(.*)?']
					]
				}
			]
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}', 'cloudflare/**/*.{test,spec}.ts'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
