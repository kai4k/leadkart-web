/**
 * The approvals gateway: Go's paths, the box and kind on the list, and the answers a decision gives (ADR 0074: the
 * request as GET returns it, or 204 once it committed, which is `null`, never a SchemaError).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	approveApproval,
	getApproval,
	listApprovals,
	rejectApproval,
	withdrawApproval
} from '#lib/features/approvals/api.ts';
import { fakeApproval } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const ID = '00000000-0000-4000-8000-0000000000c1';

function answer(body: unknown, status = 200) {
	const fetchMock = vi.fn().mockImplementation(() =>
		Promise.resolve(
			status === 204
				? new Response(null, { status })
				: new Response(JSON.stringify(body), {
						status,
						headers: { 'content-type': 'application/json' }
					})
		)
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const urlOf = (f: ReturnType<typeof answer>) => String(f.mock.calls[0]![0]);
const bodyOf = (f: ReturnType<typeof answer>) =>
	JSON.parse(String((f.mock.calls[0]![1] as RequestInit).body));

describe('approvals gateway', () => {
	it('lists one box of one kind as a keyset Page', async () => {
		const a = fakeApproval({ id: ID, kind: 'discount', state: 'pending' });
		const f = answer({ items: [a], sort: 'created:asc', has_more: true, next_cursor: 'c2' });
		const page = await listApprovals({ box: 'to_decide', kind: 'discount', page_size: 20 });
		expect(urlOf(f)).toBe('/api/v1/orders/approvals?box=to_decide&kind=discount&page_size=20');
		expect(page).toMatchObject({ items: [{ id: ID }], has_more: true, next_cursor: 'c2' });
	});

	it('reads one request', async () => {
		const f = answer(fakeApproval({ id: ID, kind: 'write_off', state: 'approved' }));
		await expect(getApproval(ID)).resolves.toMatchObject({ id: ID, kind: 'write_off' });
		expect(urlOf(f)).toBe(`/api/v1/orders/approvals/${ID}`);
	});

	it('a reject sends the reason the requester reads', async () => {
		const f = answer(null, 204);
		await rejectApproval(ID, 'Too thin');
		expect(bodyOf(f)).toEqual({ reason: 'Too thin' });
	});
});

describe.each([
	['approve', () => approveApproval(ID, 'c1')],
	['reject', () => rejectApproval(ID, 'Too thin')],
	// the requester's withdrawal is Go's cancel verb (the request then reads `withdrawn`)
	['cancel', () => withdrawApproval(ID)]
])('%s', (verb, call) => {
	it('200: the request, parsed', async () => {
		const f = answer(fakeApproval({ id: ID, kind: 'discount', state: 'approved' }));
		await expect(call()).resolves.toMatchObject({ id: ID, state: 'approved' });
		expect(urlOf(f)).toBe(`/api/v1/orders/approvals/${ID}/${verb}`);
	});

	it('204: null, not a SchemaError', async () => {
		answer(null, 204);
		await expect(call()).resolves.toBeNull();
	});
});
