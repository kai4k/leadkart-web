/**
 * The Import inbox gateway: one app's kinds (repeated `kind`), one status, keyset pages; one row; an edit (PATCH) and a
 * dismissal answer the row (200) or nothing (204, `null`); a retry goes to the kind's own module and answers the row's
 * outcome. A twin row's id rides the 409 `inbox_row_duplicate`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConflictError } from '#lib/api/api-errors.ts';
import {
	dismissInboxRow,
	editInboxRow,
	getInboxRow,
	listInboxPage,
	retryHeldRow
} from '#lib/features/imports/inbox/api.ts';
import { BulkLandedRow } from '#lib/api/generated/contract/purchase.ts';
import { fake, fakeInboxRow } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const ID = '00000000-0000-4000-8000-0000000000e1';
const TWIN = '00000000-0000-4000-8000-0000000000e9';

function answer(body: unknown, status = 200) {
	const fetchMock = vi.fn().mockResolvedValue(
		new Response(status === 204 ? null : JSON.stringify(body), {
			status,
			headers: { 'content-type': status >= 400 ? 'application/problem+json' : 'application/json' }
		})
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const call = (fetchMock: ReturnType<typeof answer>) => {
	const [url, init] = fetchMock.mock.calls[0]!;
	return { url: new URL(String(url), 'http://x'), init: init as RequestInit };
};

describe('the inbox list', () => {
	it("asks for the app's kinds, repeated, and one status", async () => {
		const row = fakeInboxRow({ id: ID, kind: 'batches' });
		const fetchMock = answer({ items: [row], has_more: true, next_cursor: 'abc' });
		const page = await listInboxPage({ kinds: ['products', 'batches'], status: 'open' }, 'abc');
		const { url } = call(fetchMock);
		expect(url.pathname).toBe('/api/v1/imports/inbox');
		expect(url.searchParams.getAll('kind')).toEqual(['products', 'batches']);
		expect(url.searchParams.get('status')).toBe('open');
		expect(url.searchParams.get('cursor')).toBe('abc');
		expect(page).toMatchObject({ items: [{ id: ID }], has_more: true, next_cursor: 'abc' });
	});
});

describe('one row and its writes', () => {
	it('reads one row by id', async () => {
		const fetchMock = answer(fakeInboxRow({ id: ID }));
		await expect(getInboxRow(ID)).resolves.toMatchObject({ id: ID });
		expect(call(fetchMock).url.pathname).toBe(`/api/v1/imports/inbox/${ID}`);
	});

	it('an edit is a PATCH of the version and the whole payload, and answers the row', async () => {
		const fetchMock = answer(fakeInboxRow({ id: ID, status: 'open', version: 4 }));
		const row = await editInboxRow(ID, { version: 3, payload: { source_key: 'P9', sku: 'X' } });
		const { url, init } = call(fetchMock);
		expect(url.pathname).toBe(`/api/v1/imports/inbox/${ID}`);
		expect(init.method).toBe('PATCH');
		expect(JSON.parse(String(init.body))).toEqual({
			version: 3,
			payload: { source_key: 'P9', sku: 'X' }
		});
		expect(row?.version).toBe(4);
	});

	it('an edit answered 204 is null: the row could not be read back', async () => {
		answer(undefined, 204);
		await expect(editInboxRow(ID, { version: 3, payload: {} })).resolves.toBeNull();
	});

	it("retry posts to the kind's retry path with a command id", async () => {
		const outcome = fake(BulkLandedRow, { index: 0, state: 'created' });
		const fetchMock = answer({ import_id: ID, row_id: ID, result: outcome });
		const COMMAND_ID = '0f8a3c4e-5b6d-4e7f-8a9b-1c2d3e4f5a6b';
		const out = await retryHeldRow('opening_payables', { row_id: ID, version: 3 }, COMMAND_ID);
		const { url, init } = call(fetchMock);
		expect(url.pathname).toBe('/api/v1/purchase/opening-payables/bulk/retry');
		expect(init.method).toBe('POST');
		expect(new Headers(init.headers).get('X-Command-Id')).toBe(COMMAND_ID);
		expect(JSON.parse(String(init.body))).toEqual({ row_id: ID, version: 3 });
		expect(out.result.state).toBe('created');
	});

	it.each([
		['suppliers', '/api/v1/purchase/suppliers/bulk/retry'],
		['products', '/api/v1/inventory/products/bulk/retry'],
		['batches', '/api/v1/inventory/batches/bulk/retry'],
		['customers', '/api/v1/crm/customers/bulk/retry'],
		['customer_accounts', '/api/v1/orders/customer-accounts/bulk/retry'],
		['opening_receivables', '/api/v1/orders/opening-receivables/bulk/retry'],
		['opening_payables', '/api/v1/purchase/opening-payables/bulk/retry']
	] as const)('%s retries at its owning module: %s', async (kind, path) => {
		const outcome = fake(BulkLandedRow, { index: 0, state: 'created' });
		const fetchMock = answer({ import_id: ID, row_id: ID, result: outcome });
		await retryHeldRow(kind, { row_id: ID, version: 1 }, ID);
		expect(call(fetchMock).url.pathname).toBe(path);
	});

	it('Dismiss posts the version and the reason', async () => {
		const fetchMock = answer(fakeInboxRow({ id: ID, status: 'dismissed' }));
		await dismissInboxRow(ID, { version: 2, reason: 'Not ours' });
		const { url, init } = call(fetchMock);
		expect(url.pathname).toBe(`/api/v1/imports/inbox/${ID}/dismiss`);
		expect(JSON.parse(String(init.body))).toEqual({ version: 2, reason: 'Not ours' });
	});

	it('an edit that makes it another open row names that row', async () => {
		answer({ error: 'inbox_row_duplicate', twin_row_id: TWIN }, 409);
		const err = await editInboxRow(ID, { version: 3, payload: {} }).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ConflictError);
		expect((err as ConflictError).twinRowId).toBe(TWIN);
	});
});
