/**
 * The generated contract is ~330 schemas; a page uses a few. A `z.object(...)` call is not known to be free of side
 * effects, so without a marker the bundler keeps every schema whether a route reads it or not.
 * `scripts/strip-zodios.mjs` marks each schema's initialiser `/*#__PURE__*\/`, so an unused one (and the schemas only
 * it names) tree-shakes. `scripts/split-contract.mjs` then gives each schema a module of its own
 * (`contract/schema/<Name>.ts`), and each OpenAPI tag a module that only re-exports the schemas its operations reach
 * (`contract/<tag>.ts`): a bundler places a whole module in one chunk, so a module of many schemas put every one of
 * them wherever any one was read. This pins the committed output (`openapi:check` pins it to the scripts).
 */
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const norm = (f: string) => f.replaceAll('\\', '/');
const read = (pattern: string) =>
	Object.fromEntries(
		globSync(pattern)
			.map(norm)
			.map((f) => [f, readFileSync(f, 'utf8')])
	);
const schemaModules = read('src/lib/api/generated/contract/schema/*.ts');
const tagModules = read('src/lib/api/generated/contract/*.ts');
const whole = readFileSync('src/lib/api/generated/openapi-zod.ts', 'utf8');
const initialisers = Object.entries(schemaModules).flatMap(([file, source]) =>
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
	it('has schemas to check, one module each, and a module per tag', () => {
		expect(initialisers.length).toBeGreaterThan(200);
		expect(Object.keys(tagModules)).toContain('src/lib/api/generated/contract/common.ts');
		expect(Object.keys(tagModules).length).toBeGreaterThan(10);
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

	it('declares each schema of the bag once, alone in a module named after it', () => {
		const declared = initialisers.map(({ name }) => name);
		expect([...declared].sort()).toEqual([...bag].sort());
		const misplaced = initialisers.filter(({ file, name }) => !file.endsWith(`/schema/${name}.ts`));
		expect(misplaced).toEqual([]);
		expect(initialisers.length).toBe(Object.keys(schemaModules).length);
	});

	it('lets a schema module read only zod and the schemas it names', () => {
		const imports = Object.entries(schemaModules).flatMap(([file, source]) =>
			[...source.matchAll(/^import \{ (\w+) \} from '([^']+)'/gm)]
				.filter(([, name, spec]) => !(name === 'z' && spec === 'zod') && spec !== `./${name}`)
				.map(([line]) => `${file}: ${line}`)
		);
		expect(imports).toEqual([]);
	});

	it('lets a tag module only re-export schema modules (it declares nothing, so it costs nothing)', () => {
		const other = Object.entries(tagModules).flatMap(([file, source]) =>
			source
				.replace(/\/\*\*[\s\S]*?\*\/\n?/, '')
				.split('\n')
				.filter((line) => line.trim() !== '')
				.filter((line) => !/^export \{ (\w+) \} from '\.\/schema\/\1';$/.test(line))
				.map((line) => `${file}: ${line}`)
		);
		expect(other).toEqual([]);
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
