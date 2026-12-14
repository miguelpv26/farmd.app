import { describe, expect, it } from 'vitest';
import { reroute } from './hooks';

const resolve = (path: string) =>
	reroute({ url: new URL(`https://farmd.app${path}`), fetch: globalThis.fetch });

describe('reroute', () => {
	it('maps localized pages to their routes', () => {
		expect(resolve('/en/')).toBe('/');
		expect(resolve('/es/about/')).toBe('/about/');
		expect(resolve('/es/methodology/')).toBe('/methodology/');
	});

	it("leaves SvelteKit's own files and static files alone", () => {
		expect(resolve('/_app/env.js')).toBeUndefined();
		expect(resolve('/_app/immutable/entry/start.js')).toBeUndefined();
		expect(resolve('/favicon.ico')).toBeUndefined();
	});

	it('does not mistake a path that only starts like a locale for one', () => {
		expect(resolve('/english/')).toBeUndefined();
	});
});
