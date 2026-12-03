/**
 * The generated contract is one module of ~300 schemas; a page uses a few. A `z.object(...)` call is not known to be
 * free of side effects, so without a marker the bundler keeps every schema in the shared chunk whether a route reads
 * it or not. `scripts/strip-zodios.mjs` marks each schema's initialiser `/*#__PURE__*\/`, so an unused one (and the
 * schemas only it names) tree-shakes. This pins the committed output (`openapi:check` pins it to the script).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const generated = readFileSync('src/lib/api/generated/openapi-zod.ts', 'utf8');
const initialisers = [...generated.matchAll(/^export const ([A-Z]\w*) = (.*)$/gm)].map((m) => ({
	name: m[1]!,
	init: m[2]!
}));

describe('the generated contract tree-shakes', () => {
	it('has schemas to check', () => {
		expect(initialisers.length).toBeGreaterThan(200);
	});

	it('marks every schema built by a call as pure (a plain alias needs no mark)', () => {
		const unmarked = initialisers
			.filter(({ init }) => !/^[A-Z]\w*;$/.test(init))
			.filter(({ init }) => !init.startsWith('/*#__PURE__*/ '))
			.map(({ name }) => name);
		expect(unmarked).toEqual([]);
	});

	it('marks nothing that is not a schema (the endpoints table and the schemas bag stay plain)', () => {
		expect(generated).toMatch(/^export const schemas = \{/m);
		expect(generated).toMatch(/^export const endpoints: readonly GeneratedEndpoint\[\] = \[/m);
	});
});
