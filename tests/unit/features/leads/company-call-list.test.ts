import { describe, expect, it } from 'vitest';
import { companyCallParams } from '#lib/features/leads/company-call-list.ts';

describe('company call list', () => {
	it('reads this month when no dates are picked', () => {
		expect(companyCallParams({}, {}, 'logged:desc', '2026-12-25')).toMatchObject({
			from: '2026-12-01',
			to: '2026-12-25'
		});
	});

	it('fills a missing start from the picked end, and sends the member', () => {
		expect(
			companyCallParams({ to: '2026-09-09' }, { logged_by: 'm1' }, 'logged:asc', '2026-12-25')
		).toEqual({ from: '2026-09-01', to: '2026-09-09', logged_by: 'm1', sort: 'logged:asc' });
	});
});
