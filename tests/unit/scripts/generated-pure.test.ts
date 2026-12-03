/**
 * The generated contract is ~330 schemas; a page uses a few. A `z.object(...)` call is not known to be free of side
 * effects, so without a marker the bundler keeps every schema whether a route reads it or not.
 * `scripts/strip-zodios.mjs` marks each schema's initialiser `/*#__PURE__*\/`, so an unused one (and the schemas only
 * it names) tree-shakes. `scripts/split-contract.mjs` then puts each schema in its tag's module (`contract/<tag>.ts`):
 * a bundler places a whole module in one chunk, so one module of every schema put every schema any app reads into the
 * chunk every app loads. This pins the committed output (`openapi:check` pins it to the scripts).
 */
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const norm = (f: string) => f.replaceAll('\\', '/');
const modules = Object.fromEntries(
	globSync('src/lib/api/generated/contract/*.ts')
		.map(norm)
		.map((f) => [f, readFileSync(f, 'utf8')])
);
const whole = readFileSync('src/lib/api/generated/openapi-zod.ts', 'utf8');
const initialisers = Object.entries(modules).flatMap(([file, source]) =>
	[...source.matchAll(/^export const ([A-Za-z_]\w*) = (.*)$/gm)].map((m) => ({
		file,
		name: m[1]!,
		init: m[2]!
	}))
);
const bag = [
	...(/^export const schemas = \{([^}]*)\}/m.exec(whole)?.[1] ?? '').matchAll(/\w+/g)
].map((m) => m[0]);

describe('the generated contract tree-shakes', () => {
	it('has schemas to check, in a common module and one module per tag', () => {
		expect(initialisers.length).toBeGreaterThan(200);
		expect(Object.keys(modules)).toContain('src/lib/api/generated/contract/common.ts');
		expect(Object.keys(modules).length).toBeGreaterThan(10);
	});

	it('marks every schema built by a call as pure (a plain alias needs no mark)', () => {
		const unmarked = initialisers
			.filter(({ init }) => !/^[A-Za-z_]\w*;$/.test(init))
			.filter(({ init }) => !init.startsWith('/*#__PURE__*/ '))
			.map(({ name }) => name);
		expect(unmarked).toEqual([]);
	});

	it('marks nothing that is not a schema (the endpoints table and the schemas bag stay plain)', () => {
		expect(whole).toMatch(/^export const schemas = \{/m);
		expect(whole).toMatch(/^export const endpoints: readonly GeneratedEndpoint\[\] = \[/m);
		expect(whole).not.toMatch(/^export const (?!schemas = |endpoints: )/m);
	});

	it('declares each schema of the bag once, in one module', () => {
		const declared = initialisers.map(({ name }) => name);
		expect(new Set(declared).size).toBe(declared.length);
		expect([...declared].sort()).toEqual([...bag].sort());
	});

	it('lets a tag module read only zod and the common module, never another tag', () => {
		const imports = Object.entries(modules).flatMap(([file, source]) =>
			[...source.matchAll(/from '([^']+)'/g)]
				.map((m) => m[1]!)
				.filter((spec) => spec !== 'zod' && !(spec === './common' && !file.endsWith('/common.ts')))
				.map((spec) => `${file}: ${spec}`)
		);
		expect(imports).toEqual([]);
	});
});

describe('the app reads the contract by tag', () => {
	it('imports schemas from a tag module, never the whole contract (types are free)', () => {
		const wholeReaders = globSync('src/**/*.{ts,svelte}')
			.map(norm)
			.filter((f) => !f.startsWith('src/lib/api/generated/'))
			.flatMap((f) =>
				[
					...readFileSync(f, 'utf8').matchAll(
						/import\s+(type\s+)?[^;]*?from\s+'[^']*generated\/(index|openapi-zod)(\.ts)?'/g
					)
				]
					.filter((m) => !m[1])
					.map(() => f)
			);
		expect(wholeReaders).toEqual([]);
	});
});
