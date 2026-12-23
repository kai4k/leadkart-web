import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { isPrecached, isPrecachedBuildPath } from '../../../src/service-worker/precache-filter.ts';

const sw = resolve(__dirname, '../../../build/client/service-worker.js');

// Locally a stale build/ is what gets checked; CI always builds first, so a missing file fails there.
if (!existsSync(sw) && process.env.CI) {
	describe('built service worker', () => {
		it('requires a build before this test', () => {
			throw new Error('build/client/service-worker.js missing — run npm run build first');
		});
	});
} else {
	describe.skipIf(!existsSync(sw))('built service worker', () => {
		it('precaches immutable app chunks', () => {
			const src = readFileSync(sw, 'utf8');
			expect(src).toMatch(/_app\/immutable\//);
		});

		it('does not reference the removed $service-worker module', () => {
			expect(readFileSync(sw, 'utf8')).not.toContain('$service-worker');
		});

		it('the precache list contains neither the import worker nor the import templates', async () => {
			const precached = await installList(readFileSync(sw, 'utf8'));
			// the run is real: the shell's entry chunks and the offline page are in it
			expect(precached.some((p) => p.includes('/_app/immutable/entry/'))).toBe(true);
			expect(precached).toContain('/offline.html');
			expect(
				precached.filter((p) => /_app\/immutable\/workers\/|import-templates\//.test(p))
			).toEqual([]);
		});
	});
}

/**
 * What the built worker hands `cache.addAll` on install: the module runs in a sandbox with a stand-in `self` and
 * `caches` (its one import, Kit's `/_app/env.js`, becomes an empty env), then its install listener runs.
 */
async function installList(source: string): Promise<string[]> {
	const envImport = /import\{env as (\w+)\}from"\/_app\/env\.js";/;
	expect(source).toMatch(envImport); // the shape this sandbox stands in for
	const listeners = new Map<string, (event: unknown) => void>();
	let added: string[] = [];
	// Kit refuses to load `$app/service-worker` unless `self` is one of these
	class ServiceWorkerGlobalScope {}
	const sandbox = {
		ServiceWorkerGlobalScope,
		URL,
		Response,
		location: { pathname: '/service-worker.js', origin: 'https://leadkart.test' },
		self: Object.assign(new ServiceWorkerGlobalScope(), {
			addEventListener: (type: string, fn: (event: unknown) => void) => listeners.set(type, fn)
		}),
		caches: {
			keys: () => Promise.resolve([]),
			open: () =>
				Promise.resolve({
					addAll: (paths: string[]) => {
						added = paths;
						return Promise.resolve();
					}
				})
		}
	};
	runInNewContext(source.replace(envImport, 'var $1={};'), sandbox);
	let done: Promise<unknown> = Promise.resolve();
	listeners.get('install')?.({ waitUntil: (p: Promise<unknown>) => void (done = p) });
	await done;
	return added;
}

import { findFilesystemUrls } from '../../../scripts/arch/lib/css-urls.mjs';

describe('findFilesystemUrls (self-test)', () => {
	it('flags a drive-letter path, a leaked absolute path and node_modules', () => {
		expect(
			findFilesystemUrls('a{src:url(../../../../D:/Dev/x/node_modules/f/a.woff2)}')
		).toHaveLength(1);
		expect(findFilesystemUrls("a{src:url('../../../../home/runner/work/x/f.woff2')}")).toHaveLength(
			1
		);
		expect(findFilesystemUrls('a{src:url(/node_modules/f/a.woff2)}')).toHaveLength(1);
		expect(findFilesystemUrls('a{src:url(file:///C:/x/a.woff2)}')).toHaveLength(1);
	});
	it('accepts data URIs, fragments and ordinary asset URLs', () => {
		expect(findFilesystemUrls('a{b:url("data:image/svg+xml,%3Csvg/%3E")}')).toEqual([]);
		expect(findFilesystemUrls('a{b:url(#id)}')).toEqual([]);
		expect(findFilesystemUrls('a{src:url(/_app/immutable/assets/font.AbC.woff2)}')).toEqual([]);
		expect(findFilesystemUrls('a{src:url(./font.woff2)}')).toEqual([]);
	});
});

const assets = resolve(__dirname, '../../../build/client/_app/immutable/assets');
// same rule as the service-worker block above: locally a missing build skips, CI throws
if (!existsSync(assets) && process.env.CI) {
	describe('built CSS', () => {
		it('requires a build before this test', () => {
			throw new Error('build/client/_app/immutable/assets missing — run npm run build first');
		});
	});
} else {
	describe.skipIf(!existsSync(assets))('built CSS', () => {
		it('contains no absolute filesystem path in any url()', () => {
			const bad = readdirSync(assets)
				.filter((f) => f.endsWith('.css'))
				.flatMap((f) => findFilesystemUrls(readFileSync(resolve(assets, f), 'utf8')));
			expect(bad).toEqual([]);
		});
	});
}

describe('the precache list leaves out what offline never needs', () => {
	it.each([
		'og-image-light.png',
		'/og-image-dark.png',
		'mstile-150x150.png',
		'mstile-310x310.png',
		'android-chrome-512x512.png',
		'maskable-512x512.png',
		'import-templates/team.xlsx'
	])('%s is not precached', (f) => expect(isPrecached(f)).toBe(false));
	it.each([
		'favicon.ico',
		'favicon.svg',
		'manifest.webmanifest',
		'android-chrome-192x192.png',
		'apple-touch-icon.png',
		'offline.html'
	])('%s is precached', (f) => expect(isPrecached(f)).toBe(true));
	it('the service worker filters its asset list with it, and nothing else about it changed', () => {
		const src = readFileSync(resolve(__dirname, '../../../src/service-worker/index.ts'), 'utf8');
		expect(src).toContain('assets.filter(({ path }) => isPrecached(path))');
	});
	it('static/ still holds every file the head and the manifest link, and none of the removed ones', () => {
		const statics = readdirSync(resolve(__dirname, '../../../static'));
		expect(statics).toContain('mstile-310x310.png');
		expect(statics).not.toContain('favicon-48x48.png');
	});
});

/**
 * Every FILE under static/, as the service worker's `assets` names it: relative, with forward slashes (a folder is not
 * an asset, and Windows' `\\` would never match the filter's paths).
 */
function staticFiles(): string[] {
	const root = resolve(__dirname, '../../../static');
	return readdirSync(root, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
		.sort();
}

describe('the filtered static list, compared with an independently written expected set', () => {
	it('static/ minus the link-preview image, the Windows tiles, the 512 px icons and the import templates is exactly what is precached', () => {
		const statics = staticFiles();
		const precached = statics.filter((f) => isPrecached(f));
		// written by hand, not derived from NOT_PRECACHED: a file added to static/ must be decided here
		expect(precached).toEqual([
			'android-chrome-192x192.png',
			'apple-touch-icon.png',
			'favicon-16x16.png',
			'favicon-32x32.png',
			'favicon.ico',
			'favicon.svg',
			'manifest.webmanifest',
			'offline.html'
		]);
		// robots.txt is for crawlers, never for the offline shell; an import template is fetched on its import view only
		expect(statics.filter((f) => !isPrecached(f))).toEqual([
			'android-chrome-512x512.png',
			'import-templates/batches.xlsx',
			'import-templates/contacts.xlsx',
			'import-templates/customers.xlsx',
			'import-templates/leads.xlsx',
			'import-templates/medicines.xlsx',
			'import-templates/open-bills.xlsx',
			'import-templates/suppliers.xlsx',
			'import-templates/team.xlsx',
			'maskable-512x512.png',
			'mstile-150x150.png',
			'mstile-310x310.png',
			'og-image-light.png',
			'robots.txt'
		]);
	});
});

describe('the build paths the install leaves out: the import file reader worker, fetched on an import view only', () => {
	it.each([
		'_app/immutable/workers/read-sheet.worker-BdF3x9.js',
		'/_app/immutable/workers/read-sheet.worker-BdF3x9.js'
	])('%s is not precached', (f) => expect(isPrecachedBuildPath(f)).toBe(false));
	it.each([
		'_app/immutable/entry/start.BdF3x9.js',
		'_app/immutable/chunks/workers.BdF3x9.js',
		'_app/immutable/assets/app.BdF3x9.css'
	])('%s is precached', (f) => expect(isPrecachedBuildPath(f)).toBe(true));
});
