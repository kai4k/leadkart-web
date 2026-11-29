import { describe, expect, it, vi } from 'vitest';
import { fakeTenant } from '../../../../support/fake/vitest.ts';

const h = vi.hoisted(() => ({ rows: [] as unknown[], typed: (): string => '' }));
vi.mock('#lib/features/operator/tenants/queries.ts', () => ({
	companySearchQuery: (typed: () => string) => {
		h.typed = typed;
		return {
			get data() {
				return h.rows;
			},
			isFetching: false,
			isError: false
		};
	}
}));

import { createCompanyPicker } from '#lib/features/operator/tenants/company-picker.svelte.ts';

describe('createCompanyPicker (RW3-1)', () => {
	it('offers the companies Go found as id, display name and slug, and follows what is typed', () => {
		h.rows = [
			fakeTenant({
				id: '00000000-0000-4000-8000-0000000000c1',
				slug: 'acme',
				display_name: 'Acme Pharma'
			})
		];
		const picker = createCompanyPicker();
		picker.setQuery('acm');
		expect(h.typed()).toBe('acm');
		expect(picker.options).toEqual([
			{ value: '00000000-0000-4000-8000-0000000000c1', label: 'Acme Pharma', description: 'acme' }
		]);
	});

	it('says what to do under the minimum and "No company matches" over it', () => {
		h.rows = [];
		const picker = createCompanyPicker();
		picker.setQuery('a');
		expect(picker.emptyState).not.toBe('No company matches');
		picker.setQuery('zzz');
		expect(picker.emptyState).toBe('No company matches');
	});
});
