import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

/**
 * The size CLIs end to end, each run as CI runs it (`node <script>` in a project directory) against a small fake
 * build: the client manifest, Kit's server manifest, the route nodes' sources and the built files.
 */
const script = (name: string) =>
	fileURLToPath(new URL(`../../../scripts/${name}`, import.meta.url));
const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

function write(root: string, path: string, content: string) {
	mkdirSync(dirname(join(root, path)), { recursive: true });
	writeFileSync(join(root, path), content);
}

/** The routes of the fake build: [route id, URL pattern, layout nodes, page node]. */
const ROUTES: Array<[string, string, number[], number]> = [
	['/(auth)/signin', '/^\\/signin\\/?$/', [0, 1], 3],
	['/(app)/home', '/^\\/home\\/?$/', [0, 2], 4],
	[
		'/(app)/leads/[view=leadview]/[[id=uuid]]',
		'/^\\/leads\\/([^/]+?)(?:\\/([^/]+))?\\/?$/',
		[0, 2],
		5
	]
];
const NODE_ROUTES = [
	'+layout.svelte',
	'(auth)/+layout.svelte',
	'(app)/+layout.svelte',
	'(auth)/signin/+page.svelte',
	'(app)/home/+page.svelte',
	'(app)/leads/[view=leadview]/[[id=uuid]]/+page.svelte'
];

function project({ routes = ROUTES, worker = false } = {}): string {
	const root = mkdtempSync(join(tmpdir(), 'lk-size-cli-'));
	dirs.push(root);
	const im = '_app/immutable';
	const manifest: Record<string, unknown> = {
		'kit/entry.js': { file: `${im}/entry/start.js`, name: 'entry/start', isEntry: true },
		'gen/app.js': {
			file: `${im}/entry/app.js`,
			name: 'entry/app',
			src: 'gen/app.js',
			isEntry: true,
			dynamicImports: NODE_ROUTES.map((_, n) => `gen/nodes/${n}.js`)
		}
	};
	NODE_ROUTES.forEach((route, n) => {
		manifest[`gen/nodes/${n}.js`] = {
			file: `${im}/nodes/${n}.js`,
			name: `nodes/${n}`,
			src: `gen/nodes/${n}.js`,
			isEntry: true,
			...(n === 0 ? { css: [`${im}/assets/0.css`] } : {})
		};
		write(root, `gen/nodes/${n}.js`, `import c from '../../src/routes/${route}';`);
		write(
			root,
			`build/client/${im}/nodes/${n}.js`,
			`export const node${n} = ${'1'.repeat(200 * (n + 1))};`
		);
	});
	write(root, '.svelte-kit/output/client/.vite/manifest.json', JSON.stringify(manifest));
	write(
		root,
		'.svelte-kit/output/server/manifest.js',
		`export const manifest = { routes: [${routes
			.map(
				([id, pattern, layouts, leaf]) =>
					`{ id: ${JSON.stringify(id)}, pattern: ${pattern}, page: { layouts: [${layouts.join(',')}], leaf: ${leaf} } }`
			)
			.join(',')}] };`
	);
	write(root, `build/client/${im}/entry/start.js`, 'export const start = 1;');
	write(root, `build/client/${im}/entry/app.js`, 'export const app = 1;');
	write(root, `build/client/${im}/assets/0.css`, 'body { margin: 0 }');
	if (worker) write(root, `build/client/${im}/workers/reader.js`, 'self.onmessage = () => {};');
	return root;
}

const run = (name: string, cwd: string, args: string[] = [], env: Record<string, string> = {}) =>
	spawnSync(process.execPath, [script(name), ...args], {
		cwd,
		encoding: 'utf8',
		env: { ...process.env, SIZE_APPROVED: '', ...env }
	});

describe('size:critical (scripts/check-bundle-size.mjs)', () => {
	it('prints each key route’s JS and CSS and passes under the cap', () => {
		const out = run('check-bundle-size.mjs', project());
		expect(out.status).toBe(0);
		for (const path of ['/signin', '/home', '/leads/all'])
			expect(out.stdout).toMatch(new RegExp(`${path.replace('/', '\\/')}\\s+JS .* \\+ CSS .* = `));
		expect(out.stdout).toMatch(/Largest: [\d.]+ kB {2}\(cap: \d+ kB\) ok/);
	});

	it('fails when a key route is gone from the build', () => {
		const out = run('check-bundle-size.mjs', project({ routes: ROUTES.slice(1) }));
		expect(out.status).not.toBe(0);
		expect(out.stderr).toContain('/(auth)/signin');
	});

	it('fails without a build', () => {
		const out = run('check-bundle-size.mjs', mkdtempSync(join(tmpdir(), 'lk-size-empty-')));
		expect(out.status).toBe(1);
		expect(out.stderr).toContain('npm run build');
	});
});

describe('size:report (scripts/size-report.mjs)', () => {
	const report = (root: string) =>
		JSON.parse(readFileSync(join(root, 'size-report.json'), 'utf8')) as {
			areas: Record<string, { label: string; gzip: number }>;
		};

	it('writes every area in a stable order (shared, the apps by name, then CSS and the worker), with its markdown', () => {
		const root = project({ worker: true });
		expect(run('size-report.mjs', root).status).toBe(0);
		expect(Object.keys(report(root).areas)).toEqual([
			'shared',
			'auth',
			'home',
			'leads',
			'css',
			'worker'
		]);
		expect(report(root).areas.leads?.gzip).toBeGreaterThan(0);
		expect(readFileSync(join(root, 'size-report.md'), 'utf8')).toContain(
			'| leads app, own route chunks |'
		);
	});

	it('leaves out an area with no files (no worker in the build)', () => {
		const root = project();
		expect(run('size-report.mjs', root).status).toBe(0);
		expect(report(root).areas).not.toHaveProperty('worker');
	});
});

describe('size:diff (scripts/size-diff.mjs)', () => {
	const reports = (base: number, pr: number) => {
		const root = mkdtempSync(join(tmpdir(), 'lk-size-diff-'));
		dirs.push(root);
		const area = (gzip: number) => JSON.stringify({ areas: { shared: { label: 'Shared', gzip } } });
		write(root, 'base.json', area(base));
		write(root, 'pr.json', area(pr));
		return root;
	};

	it('exits 0 when nothing fails', () => {
		const root = reports(100_000, 101_000);
		expect(run('size-diff.mjs', root, ['base.json', 'pr.json']).status).toBe(0);
	});

	it('exits 1 on growth past the rule, 0 with SIZE_APPROVED=1', () => {
		const root = reports(100_000, 120_000);
		const failed = run('size-diff.mjs', root, ['base.json', 'pr.json']);
		expect(failed.status).toBe(1);
		expect(failed.stdout).toContain('`size-approved`');
		expect(
			run('size-diff.mjs', root, ['base.json', 'pr.json'], { SIZE_APPROVED: '1' }).status
		).toBe(0);
	});

	it('writes the comment to --out, the same as it prints, under the base ref it is given', () => {
		const root = reports(100_000, 101_000);
		const out = run('size-diff.mjs', root, [
			'base.json',
			'pr.json',
			'--out',
			'diff.md',
			'--base-ref',
			'release'
		]);
		expect(existsSync(join(root, 'diff.md'))).toBe(true);
		const written = readFileSync(join(root, 'diff.md'), 'utf8');
		expect(out.stdout).toContain(written.trim());
		expect(written).toContain('| Area | release (kB) |');
	});

	it('exits 2, not 1, on a bad call or an unreadable report', () => {
		const root = reports(1, 1);
		const usage = run('size-diff.mjs', root, ['base.json']);
		expect(usage.status).toBe(2);
		expect(usage.stderr).toContain('usage:');
		write(root, 'broken.json', '{ not json');
		const broken = run('size-diff.mjs', root, ['broken.json', 'pr.json']);
		expect(broken.status).toBe(2);
		expect(broken.stderr).toContain('cannot compare the reports');
	});
});
