import { describe, expect, it } from 'vitest';
import {
	findUrlDependencyViolations,
	isRegistrySpec
} from '../../../scripts/arch/check-url-dependencies.mjs';

/** Self-test of the URL-dependency gate: fixtures, not the repository. */
const SPEC = 'https://cdn.example.test/lib-1.0.0/lib-1.0.0.tgz';
const INTEGRITY = 'sha512-AAAA';
const ALLOW = { lib: { spec: SPEC, resolved: SPEC, integrity: INTEGRITY, why: 'not on npm' } };
const pkg = (deps: Record<string, string>) => JSON.stringify({ dependencies: deps });
const lock = (entries: Record<string, object>) =>
	JSON.stringify({ packages: { '': {}, ...entries } });
const REGISTRY = {
	'node_modules/zod': {
		version: '4.0.0',
		resolved: 'https://registry.npmjs.org/zod/-/zod-4.0.0.tgz',
		integrity: 'sha512-Z'
	}
};
const LISTED = { 'node_modules/lib': { version: '1.0.0', resolved: SPEC, integrity: INTEGRITY } };
const run = (p: string, l: string, allow: Record<string, (typeof ALLOW)['lib']> = ALLOW) =>
	findUrlDependencyViolations(p, l, allow);

describe('isRegistrySpec', () => {
	it.each(['^1.2.3', '~1', '1.0.0', 'latest', '>=2 <3', 'npm:other@^1'])(
		'%s is the registry',
		(s) => expect(isRegistrySpec(s)).toBe(true)
	);
	it.each([
		SPEC,
		'git+https://x.test/a.git',
		'git@github.com:a/b.git',
		'github:a/b',
		'a/b#main',
		'file:../x',
		'link:../x',
		'/abs/x.tgz',
		'./x.tgz',
		'../x',
		'~/x',
		'x.tgz'
	])('%s is not', (s) => expect(isRegistrySpec(s)).toBe(false));
});

describe('check-url-dependencies', () => {
	it('passes a registry-only tree and a listed URL dependency with its pinned integrity', () => {
		expect(run(pkg({ zod: '^4' }), lock(REGISTRY), {})).toEqual([]);
		expect(run(pkg({ lib: SPEC }), lock({ ...REGISTRY, ...LISTED }))).toEqual([]);
	});

	it('fails a URL dependency that is not on the list', () => {
		const out = run(pkg({ lib: SPEC }), lock(LISTED), {});
		expect(out.join('\n')).toMatch(/package\.json.*lib.*not on the list/);
		expect(out.join('\n')).toMatch(/package-lock\.json.*lib.*not on the list/);
	});

	it('fails a listed dependency whose spec moved', () => {
		const moved = 'https://cdn.example.test/lib-1.0.1/lib-1.0.1.tgz';
		expect(run(pkg({ lib: moved }), lock(LISTED)).join('\n')).toMatch(/lib.*spec/);
	});

	it('fails a missing integrity', () => {
		const bare = { 'node_modules/lib': { version: '1.0.0', resolved: SPEC } };
		expect(run(pkg({ lib: SPEC }), lock(bare)).join('\n')).toMatch(/lib.*no integrity/);
	});

	it('fails a changed integrity or a changed resolved URL', () => {
		const changed = {
			'node_modules/lib': { ...LISTED['node_modules/lib'], integrity: 'sha512-BBBB' }
		};
		expect(run(pkg({ lib: SPEC }), lock(changed)).join('\n')).toMatch(/lib.*integrity.*changed/);
		const other = { 'node_modules/lib': { ...LISTED['node_modules/lib'], resolved: `${SPEC}?x` } };
		expect(run(pkg({ lib: SPEC }), lock(other)).join('\n')).toMatch(/lib.*resolved/);
	});

	it('fails a non-registry package that only the lock carries (a transitive one)', () => {
		const sneaky = {
			'node_modules/a/node_modules/evil': {
				resolved: 'https://evil.test/e.tgz',
				integrity: 'sha512-E'
			}
		};
		expect(run(pkg({ zod: '^4' }), lock({ ...REGISTRY, ...sneaky }), {}).join('\n')).toMatch(
			/evil.*not on the list/
		);
	});

	it('fails a list entry with no reason, or a blank one', () => {
		const entry = ALLOW.lib;
		const missing = {
			lib: { spec: entry.spec, resolved: entry.resolved, integrity: entry.integrity }
		};
		const blank = { lib: { ...entry, why: '   ' } };
		for (const allow of [missing, blank])
			// @ts-expect-error entries with no reason, on purpose
			expect(run(pkg({ lib: SPEC }), lock(LISTED), allow).join('\n')).toMatch(/lib.*why/);
	});

	it('fails a stale list entry: nothing in package.json or the lock uses it any more', () => {
		expect(run(pkg({ zod: '^4' }), lock(REGISTRY)).join('\n')).toMatch(/lib.*stale/);
	});
});
