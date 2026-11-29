import { describe, expect, it } from 'vitest';
import { companyStatusOf } from '#lib/features/operator/tenants/view-models.ts';

describe('companyStatusOf', () => {
	it('reads a status the list knows', () => {
		expect(companyStatusOf('suspended')).toBe('suspended');
	});
	it('reads anything else as all, never an empty page', () => {
		expect(companyStatusOf('bogus')).toBeNull();
		expect(companyStatusOf(undefined)).toBeNull();
	});
});
