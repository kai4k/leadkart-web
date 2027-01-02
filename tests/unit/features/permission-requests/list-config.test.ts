import { describe, expect, it } from 'vitest';
import { requestListParams } from '#lib/components/data/request-list-config.ts';
import { PERMISSION_QUEUE_LIST } from '#lib/features/permission-requests/list-config.ts';

describe('permission approver queue list', () => {
	it('is oldest first by default', () => {
		expect(PERMISSION_QUEUE_LIST.sort.options.map((o) => o.value)).toEqual([
			'created:asc',
			'created:desc'
		]);
	});

	it('the requester is a page filter, never a URL one', () => {
		expect(Object.keys(PERMISSION_QUEUE_LIST.url)).toEqual(['created_from', 'created_to']);
		expect(PERMISSION_QUEUE_LIST.page?.requester?.member).toBe(true);
	});

	it('sends the sort and filters, and every requester picked (the picker holds the cap)', () => {
		const requester = Array.from({ length: 30 }, (_, i) => `m${i}`);
		expect(requestListParams({ created_from: '2026-12-01' }, requester, 'created:desc')).toEqual({
			sort: 'created:desc',
			requester,
			created_from: '2026-12-01'
		});
	});

	it('sends nothing for the default order and empty filters', () => {
		expect(requestListParams({}, [], 'created:asc')).toEqual({});
	});
});
