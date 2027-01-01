/**
 * The generated contract is ~330 schemas; a page uses a few. A `z.object(...)` call is not known to be free of side
 * effects, so without a marker the bundler keeps every schema whether a route reads it or not.
 * `scripts/openapi/generate-zod.mjs` marks every call `/*#__PURE__*\/`, so an unused schema (and the schemas only
 * it names) tree-shakes. It gives each schema a module of its own
 * (`contract/schema/<Name>.ts`), and each OpenAPI tag a module that only re-exports the schemas its operations reach
 * (`contract/<tag>.ts`): a bundler places a whole module in one chunk, so a module of many schemas put every one of
 * them wherever any one was read. This pins the committed output (`openapi:check` pins it to the scripts and the spec
 * snapshot). Imports are read with the shared parser (`tests/support/module-graph.ts`), so every spelling counts.
 */
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createModuleGraph, importsOf, type ModuleGraph } from '../../support/module-graph.ts';

type Files = Readonly<Record<string, string>>;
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
const exported = [...(/^export \{([^}]*)\}/m.exec(whole)?.[1] ?? '').matchAll(/\w+/g)].map(
	(m) => m[0]
);
/** The start of a call chain (`z.string(`, `Other.optional(`) with no mark before it. */
const UNMARKED = /(?<!\/\*#__PURE__\*\/\s*|[\w$.]|\.\s+)\b(?:z|[A-Z]\w*)\s*\.\s*\w+\(/;

/** `file: spec` for each import of a schema module that is neither `{ z }` from zod nor `{ N }` from `./N`. */
export function strayImports(modules: Files): string[] {
	return Object.entries(modules).flatMap(([file, source]) =>
		importsOf(source, file)
			.filter(({ spec, kind, typeOnly, bindings }) => {
				const [only, ...more] = bindings;
				if (kind !== 'import' || typeOnly || !only || more.length || only.imported !== only.local)
					return true;
				return spec === 'zod' ? only.imported !== 'z' : spec !== `./${only.imported}`;
			})
			.map(({ spec }) => `${file}: ${spec}`)
	);
}

const WHOLE = new Set(['src/lib/api/generated/index.ts', 'src/lib/api/generated/openapi-zod.ts']);

/** `file: spec` for each import of `files` that loads the whole contract (a type-only import loads nothing). */
export function wholeContractReaders(graph: ModuleGraph, files: Files): string[] {
	return Object.keys(files).flatMap((f) =>
		graph
			.edges(f)
			.filter(({ typeOnly, target }) => !typeOnly && target !== undefined && WHOLE.has(target))
			.map(({ spec }) => `${f}: ${spec}`)
	);
}

describe('the generated contract tree-shakes', () => {
	it('has schemas to check, one module each, and a module per tag', () => {
		expect(initialisers.length).toBeGreaterThan(200);
		expect(Object.keys(tagModules).length).toBeGreaterThan(10);
	});

	it('marks every schema built by a call as pure (a plain alias needs no mark)', () => {
		const unmarked = initialisers
			.filter(({ init }) => !/^[A-Za-z_]\w*;$/.test(init))
			.filter(({ init }) => !init.startsWith('/*#__PURE__*/ '))
			.map(({ name }) => name);
		expect(unmarked).toEqual([]);
	});

	it('marks every nested call too: no call inside a schema keeps what it names', () => {
		const unmarked = Object.entries(schemaModules)
			.filter(([, source]) => UNMARKED.test(source.replace(/^\/\*\*[\s\S]*?\*\//, '')))
			.map(([file]) => file);
		expect(unmarked).toEqual([]);
	});

	it('declares no schema in the whole-contract module: only the endpoints table, which stays plain', () => {
		expect(whole).toMatch(/^export const endpoints: readonly GeneratedEndpoint\[\] = \[/m);
		expect(whole).not.toMatch(/^export const (?!endpoints: )/m);
	});

	it('exports each schema once, declared, alone in a module named after it', () => {
		const declared = initialisers.map(({ name }) => name);
		expect([...declared].sort()).toEqual([...exported].sort());
		const misplaced = initialisers.filter(({ file, name }) => !file.endsWith(`/schema/${name}.ts`));
		expect(misplaced).toEqual([]);
		expect(initialisers.length).toBe(Object.keys(schemaModules).length);
	});

	it('reads every import form of a schema module (M1)', () => {
		const m = (imports: string) => ({ 'schema/A.ts': `${imports}\nexport const A = 1;` });
		expect(strayImports(m("import { z } from 'zod';\nimport { B } from './B';"))).toEqual([]);
		expect(strayImports(m("import { B, C } from './B';"))).toEqual(['schema/A.ts: ./B']);
		expect(strayImports(m("import * as c from '../common';"))).toEqual(['schema/A.ts: ../common']);
		expect(strayImports(m("import '../x';"))).toEqual(['schema/A.ts: ../x']);
		expect(strayImports(m("import type { B } from './B';"))).toEqual(['schema/A.ts: ./B']);
		expect(strayImports(m("export { B } from './B';"))).toEqual(['schema/A.ts: ./B']);
	});

	it('lets a schema module read only zod and the schemas it names', () => {
		expect(strayImports(schemaModules)).toEqual([]);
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
	it('finds every spelling of a whole-contract read: re-export, dynamic, directory (M1)', () => {
		const files = {
			'src/lib/api/generated/index.ts': '',
			'src/lib/api/generated/openapi-zod.ts': '',
			'src/lib/features/a/api.ts': "export { X } from '#lib/api/generated/index.ts';",
			'src/lib/features/b/api.ts': "const m = () => import('../../api/generated/openapi-zod');",
			'src/lib/features/c/api.ts': "import { X } from '#lib/api/generated';",
			'src/lib/features/d/api.ts': "import type { X } from '#lib/api/generated/index.ts';"
		};
		const readers = Object.fromEntries(
			Object.entries(files).filter(([f]) => f.startsWith('src/lib/features/'))
		);
		expect(wholeContractReaders(createModuleGraph(files), readers)).toEqual([
			'src/lib/features/a/api.ts: #lib/api/generated/index.ts',
			'src/lib/features/b/api.ts: ../../api/generated/openapi-zod',
			'src/lib/features/c/api.ts: #lib/api/generated'
		]);
	});

	it('imports schemas from a tag module, never the whole contract (types are free)', () => {
		const files = read('src/**/*.{ts,svelte}');
		const app = Object.fromEntries(
			Object.entries(files).filter(([f]) => !f.startsWith('src/lib/api/generated/'))
		);
		expect(wholeContractReaders(createModuleGraph(), app)).toEqual([]);
	});
});
