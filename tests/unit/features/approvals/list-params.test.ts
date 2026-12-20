/**
 * The approval and permission-request queues on Go's list grammar (ADR 0089, §5bs): oldest first unless the person
 * picks newest, the requester and day filters, and bulk approve of discounts and write-offs with its per-row answer.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { locale, waitLocale } from 'svelte-i18n';
import '#lib/i18n/index.ts';
import { requestListParams } from '#lib/components/data/request-list-config.ts';
import { bulkApprove, listApprovals } from '#lib/features/approvals/api.ts';
import {
	bulkApproveActions,
	bulkApproveSummary,
	BULK_APPROVE_LIMIT
} from '#lib/features/approvals/bulk-actions.ts';
import { APPROVALS_MINE_LIST, APPROVALS_QUEUE_LIST } from '#lib/features/approvals/list-config.ts';
import { BulkApproveResponse } from '#lib/api/generated/contract/orders.ts';
import { fake } from '../../../support/fake/vitest.ts';
import { listPermissionRequests } from '#lib/features/permission-requests/api.ts';
import { PERMISSION_QUEUE_LIST } from '#lib/features/permission-requests/list-config.ts';

afterEach(() => vi.unstubAllGlobals());

const A = '00000000-0000-4000-8000-0000000000c1';
const B = '00000000-0000-4000-8000-0000000000c2';

function answer(body: unknown) {
	const f = vi
		.fn()
		.mockImplementation(() =>
			Promise.resolve(
				new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })
			)
		);
	vi.stubGlobal('fetch', f);
	return f;
}
const urlOf = (f: ReturnType<typeof answer>) => new URL(String(f.mock.calls[0]![0]), 'http://x');

describe('the queues’ sorts and filters', () => {
	it('every queue offers oldest first as its default, then newest', () => {
		for (const config of [APPROVALS_QUEUE_LIST, APPROVALS_MINE_LIST, PERMISSION_QUEUE_LIST]) {
			const sort = config.sort as unknown as { options: { value: string }[] };
			expect(sort.options.map((o) => o.value)).toEqual(['created:asc', 'created:desc']);
		}
	});

	it('Go’s default order and an empty filter are left out, so the unfiltered read is one cache entry', () => {
		expect(JSON.stringify(requestListParams({}, [], 'created:asc'))).toBe('{}');
		expect(
			requestListParams(
				{ created_from: '2026-12-01', created_to: '2026-12-09' },
				[A],
				'created:desc'
			)
		).toEqual({
			sort: 'created:desc',
			requester: [A],
			created_from: '2026-12-01',
			created_to: '2026-12-09'
		});
	});

	it('only a queue filters by requester, and that pick is page state, never the URL', () => {
		expect(APPROVALS_QUEUE_LIST.page).toHaveProperty('requester');
		expect(PERMISSION_QUEUE_LIST.page).toHaveProperty('requester');
		expect(APPROVALS_MINE_LIST.page).toBeUndefined();
		expect(APPROVALS_QUEUE_LIST.url).not.toHaveProperty('requester');
	});

	it('the gateways send them and answer the order Go used', async () => {
		let f = answer({ items: [], sort: 'created:desc', has_more: false });
		const page = await listApprovals({
			box: 'to_decide',
			kind: 'discount',
			requester: [A, B],
			sort: 'created:desc'
		});
		expect(urlOf(f).searchParams.getAll('requester')).toEqual([A, B]);
		expect(urlOf(f).searchParams.get('sort')).toBe('created:desc');
		expect(page.meta).toEqual({ sort: 'created:desc' });

		f = answer({ requests: [], sort: 'created:asc', has_more: false });
		await listPermissionRequests({ role: 'approver', created_from: '2026-12-01' });
		expect(urlOf(f).searchParams.get('created_from')).toBe('2026-12-01');
	});
});

describe('bulk approve', () => {
	it('is offered only in the queue for discounts and write-offs', () => {
		const open = () => {};
		for (const kind of ['discounts', 'write-offs'] as const) {
			expect(bulkApproveActions({ box: 'queue', kind }, open).map((a) => a.label)).toEqual([
				'Approve selected'
			]);
			expect(bulkApproveActions({ box: 'mine', kind }, open)).toEqual([]);
		}
		expect(bulkApproveActions({ box: 'queue', kind: 'permissions' }, open)).toEqual([]);
		expect(bulkApproveActions({ box: 'queue', kind: 'email-changes' }, open)).toEqual([]);
		expect(BULK_APPROVE_LIMIT).toBe(50);
	});

	it('posts the ids and the note under the command id', async () => {
		const f = answer(fake(BulkApproveResponse, { approved: 2, skipped: [] }));
		await bulkApprove([A, B], 'Season scheme', 'cmd-1');
		expect(urlOf(f).pathname).toBe('/api/v1/orders/approvals/bulk-approve');
		const init = f.mock.calls[0]![1] as RequestInit;
		expect(JSON.parse(String(init.body))).toEqual({
			approval_ids: [A, B],
			note: 'Season scheme'
		});
		expect(new Headers(init.headers).get('X-Command-Id')).toBe('cmd-1');
	});

	it('says what was approved and why each skipped request was not', async () => {
		locale.set('en');
		await waitLocale();
		const summary = bulkApproveSummary(
			fake(BulkApproveResponse, {
				approved: 1,
				skipped: [
					{ approval_id: A, code: 'not_pending' },
					{ approval_id: B, code: 'not_decider' }
				]
			}),
			(id) => (id === A ? 'QT-1' : 'QT-2')
		);
		expect(summary).toEqual({
			message: '1 request approved, 2 skipped',
			variant: 'warning',
			skipped: [
				{ name: 'QT-1', why: 'Already decided or withdrawn.' },
				{ name: 'QT-2', why: 'Someone else has to decide this one.' }
			]
		});
	});
});
