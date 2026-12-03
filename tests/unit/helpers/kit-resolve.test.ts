import { describe, expect, it } from 'vitest';
import { fillRoute } from './kit-resolve.ts';

describe('fillRoute', () => {
	it('drops the group and fills a bare, a matched and an optional segment', () => {
		expect(fillRoute('/(app)/x/[id]', { id: 'a' })).toBe('/x/a');
		expect(fillRoute('/(app)/x/[kind=orderkind]/[[id=uuid]]', { kind: 'k', id: 'a' })).toBe(
			'/x/k/a'
		);
	});

	it('leaves a segment with no value out', () => {
		expect(fillRoute('/(app)/x/[kind=orderkind]/[[id=uuid]]', { kind: 'k' })).toBe('/x/k');
		expect(fillRoute('/(app)/x/[[id]]')).toBe('/x');
	});
});
