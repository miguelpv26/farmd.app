// @ts-check
// Zips the built site for Cloudflare Pages' "Upload assets" (Direct Upload), mirroring
// miguelpv.dev's deploy script: `pnpm run deploy` builds, then this writes farmd_app.zip
// with sitemap.xml generated on the way. (`pnpm deploy`, without `run`, is a different,
// built-in pnpm command.)
//
// Unlike miguelpv.dev there is no whitelist: SvelteKit's build/ holds only what ships.
// Direct Upload doesn't run Pages Functions; the `/` language redirect is the separate
// Worker in cloudflare/worker.js.

import { ZipArchive } from 'archiver';
import { createWriteStream, existsSync } from 'node:fs';

const SITE_ORIGIN = 'https://farmd.app'; // also in src/lib/components/Seo.svelte
const BUILD_DIR = 'build';
const OUTPUT = 'farmd_app.zip';

/**
 * Each group is one page in both locales. x-default resolves to the English URL.
 * Keep in step with PAGES in vite.config.ts: a new page needs a line here too.
 * The root `/` is left out on purpose: it is a noindex redirect (cloudflare/worker.js),
 * and a sitemap should only list pages meant to be indexed.
 *
 * @type {{ en: string; es: string; priority: string }[]}
 */
const GROUPS = [
	{ en: '/en/', es: '/es/', priority: '1.0' },
	{ en: '/en/methodology/', es: '/es/methodology/', priority: '0.6' },
	{ en: '/en/about/', es: '/es/about/', priority: '0.6' }
];

/** Today's date (YYYY-MM-DD, local time) for <lastmod>: every deploy stamps "now". */
function today() {
	const d = new Date();
	/** @param {number} n */
	const pad = (n) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function buildSitemap() {
	const lastMod = today();

	/** @param {{ en: string; es: string }} group */
	const altLinksFor = (group) =>
		[
			['en', group.en],
			['es', group.es],
			['x-default', group.en]
		]
			.map(
				([lang, path]) =>
					`      <xhtml:link rel="alternate" hreflang="${lang}" href="${SITE_ORIGIN}${path}" />`
			)
			.join('\n');

	/**
	 * @param {string} loc
	 * @param {{ en: string; es: string; priority: string }} group
	 */
	const urlBlock = (loc, group) => `  <url>
    <loc>${SITE_ORIGIN}${loc}</loc>
    <lastmod>${lastMod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${group.priority}</priority>
${altLinksFor(group)}
  </url>`;

	const blocks = GROUPS.flatMap((group) => [urlBlock(group.en, group), urlBlock(group.es, group)]);

	return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">

${blocks.join('\n\n')}

</urlset>
`;
}

if (!existsSync(`${BUILD_DIR}/index.html`)) {
	console.error(
		`No ${BUILD_DIR}/index.html: run \`pnpm build\` first (or use \`pnpm run deploy\`).`
	);
	process.exit(1);
}

const output = createWriteStream(OUTPUT);
const archive = new ZipArchive({ zlib: { level: 9 } });

output.on('close', () => {
	const kb = (archive.pointer() / 1024).toFixed(1);
	console.log(`${OUTPUT} created — ${kb} KB`);
});

archive.on('warning', (err) => {
	throw err;
});
archive.on('error', (err) => {
	throw err;
});

archive.pipe(output);

// The whole static site, at the root of the zip (index.html, _headers, en/, es/, _app/ …).
archive.directory(`${BUILD_DIR}/`, false);

// Generated at deploy time so <lastmod> is the deploy date.
archive.append(buildSitemap(), { name: 'sitemap.xml' });

await archive.finalize();
