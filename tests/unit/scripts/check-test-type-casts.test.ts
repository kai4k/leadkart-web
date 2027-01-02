import { describe, expect, it } from 'vitest';
import { testTypeCastViolations } from '../../../scripts/arch/check-test-type-casts.mjs';

const lines = (src: string, rel = 'tests/unit/x.test.ts'): number[] =>
	testTypeCastViolations(src, rel).map((v) => v.line);

describe('check-test-type-casts', () => {
	it('fails on a cast to never or any, and to arrays of them', () => {
		expect(lines('f(x as never);')).toEqual([1]);
		expect(lines('const a = 1;\nf(x as any);')).toEqual([2]);
		expect(lines('f(x as never[], y as any[]);')).toEqual([1, 1]);
		expect(lines('f(<never>x);')).toEqual([1]);
		expect(lines('<script lang="ts">\n\tf(x as never);\n</script>', 'tests/x.svelte')).toEqual([2]);
	});

	it('passes typed casts, `never` as a type and the words in strings and comments', () => {
		expect(lines('f(x as Props, y as const);')).toEqual([]);
		expect(lines('function fail(): never {\n\tthrow new TypeError();\n}')).toEqual([]);
		expect(lines("// x as never\nconst s = 'x as never';")).toEqual([]);
	});
});

describe('check-test-type-casts: never or any anywhere inside the cast type', () => {
	it('fails on generics, unions and nested arrays', () => {
		expect(lines('f(x as Record<string, any>);')).toEqual([1]);
		expect(lines('f(x as Foo<never>);')).toEqual([1]);
		expect(lines('f(x as never[][]);')).toEqual([1]);
		expect(lines('f(x as string | any);')).toEqual([1]);
		expect(lines('f(x as { a: any });')).toEqual([1]);
	});
	it('passes the parameters and return of a function type', () => {
		expect(lines('f(x as (...args: never[]) => void, y as new (...args: any[]) => T);')).toEqual(
			[]
		);
		expect(lines('f(x as () => never);')).toEqual([]);
	});
});
