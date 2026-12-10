/**
 * The contract generator marks every call of a schema's initialiser pure, not only the outermost: a call the bundler
 * cannot prove free of side effects is kept with its arguments, so one unmarked `z.array(Other)` deep in an unused
 * schema keeps `Other`, and what `Other` names, in the chunk (`scripts/openapi/mark-pure.mjs`).
 */
import { describe, expect, it } from 'vitest';
import { markPureCalls } from '../../../scripts/openapi/mark-pure.mjs';

const P = '/*#__PURE__*/ ';

describe('markPureCalls', () => {
	it('marks each call chain of an initialiser, nested ones included, once each', () => {
		const out = markPureCalls(
			'export const A = z.object({ id: z.string().uuid(), list: z.array(B), tag: B.optional() }).passthrough();'
		);
		expect(out).toBe(
			`export const A = ${P}z.object({ id: ${P}z.string().uuid(), list: ${P}z.array(B), tag: ${P}B.optional() }).passthrough();`
		);
	});

	it('marks a call inside an array or a call argument', () => {
		expect(markPureCalls("export const U = z.union([A, z.null(), z.enum(['a', 'b'])]);")).toBe(
			`export const U = ${P}z.union([A, ${P}z.null(), ${P}z.enum(['a', 'b'])]);`
		);
	});

	it('leaves strings, plain aliases and literals alone', () => {
		const src =
			"export const S = z.string().regex(/^a.b\\(c\\)$/).describe('x.y() z.object()');\nexport const Alias = Other;\nexport const n = 1;";
		expect(markPureCalls(src)).toBe(
			`export const S = ${P}z.string().regex(/^a.b\\(c\\)$/).describe('x.y() z.object()');\nexport const Alias = Other;\nexport const n = 1;`
		);
	});

	it('does not mark twice (idempotent), nor a function body', () => {
		const once = markPureCalls('export const A = z.object({ a: z.lazy(() => B.optional()) });');
		expect(once).toBe(`export const A = ${P}z.object({ a: ${P}z.lazy(() => B.optional()) });`);
		expect(markPureCalls(once)).toBe(once);
	});

	it('marks nothing outside an initialiser of a schema (the bag, the endpoints table)', () => {
		const src =
			'export const schemas = { A, B };\nexport const endpoints = [{ response: z.void() }];';
		expect(markPureCalls(src, { skip: ['schemas', 'endpoints'] })).toBe(src);
	});
});
