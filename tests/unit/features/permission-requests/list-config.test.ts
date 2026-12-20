import { describe, expect, it } from 'vitest';
import {
	permissionRequestSort,
	PERMISSION_REQUESTS_LIST
} from '#lib/features/permission-requests/list-config.ts';
import { permissionRequestListParams } from '#lib/features/permission-requests/view-models.ts';

describe('permission requests list', () => {
	it('the queue is oldest first by default; your own requests are newest first', () => {
		expect(permissionRequestSort('queue').options.map((o) => o.value)).toEqual([
			'created:asc',
			'created:desc'
		]);
		expect(permissionRequestSort('mine').options.map((o) => o.value)).toEqual(['created:desc']);
	});

	it('the requester is a page filter, never a URL one', () => {
		expect(Object.keys(PERMISSION_REQUESTS_LIST.url)).toEqual(['created_from', 'created_to']);
		expect(PERMISSION_REQUESTS_LIST.page?.requester?.member).toBe(true);
	});

	it('sends the queue its sort and filters, at most 25 requesters', () => {
		const requester = Array.from({ length: 30 }, (_, i) => `m${i}`);
		const params = permissionRequestListParams(
			'queue',
			{ created_from: '2026-12-01' },
			{ requester },
			'created:desc'
		);
		expect(params).toEqual({
			role: 'approver',
			sort: 'created:desc',
			requester: requester.slice(0, 25),
			created_from: '2026-12-01',
			created_to: undefined
		});
	});

	it('sends your own requests no sort and no filter (Go refuses them)', () => {
		expect(
			permissionRequestListParams(
				'mine',
				{ created_from: '2026-12-01' },
				{ requester: ['m1'] },
				'created:asc'
			)
		).toEqual({ role: 'requester' });
	});
});
