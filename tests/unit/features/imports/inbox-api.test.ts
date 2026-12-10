/**
 * The Import inbox gateway: one app's kinds (repeated `kind`), one status, keyset pages; one row; Retry and Dismiss
 * answer the row (200) or nothing (204, `null`). A twin row's id rides the 409 `inbox_row_duplicate`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConflictError } from '#lib/api/errors.ts';
import {
	dismissInboxRow,
	getInboxRow,
	listInboxPage,
	retryInboxRow
} from '#lib/features/imports/inbox/api.ts';
import { fakeInboxRow } from '../../../support/fake/vitest.ts';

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

	it('Retry posts the version and the edited row, and answers the row', async () => {
		const fetchMock = answer(fakeInboxRow({ id: ID, status: 'resolved' }));
		const row = await retryInboxRow(ID, { version: 3, payload: { source_key: 'P9', sku: 'X' } });
		const { url, init } = call(fetchMock);
		expect(url.pathname).toBe(`/api/v1/imports/inbox/${ID}/retry`);
		expect(init.method).toBe('POST');
		expect(JSON.parse(String(init.body))).toEqual({
			version: 3,
			payload: { source_key: 'P9', sku: 'X' }
		});
		expect(row?.status).toBe('resolved');
	});

	it('Retry without an edit sends only the version; a 204 is null', async () => {
		const fetchMock = answer(undefined, 204);
		await expect(retryInboxRow(ID, { version: 3 })).resolves.toBeNull();
		expect(JSON.parse(String(call(fetchMock).init.body))).toEqual({ version: 3 });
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
		const err = await retryInboxRow(ID, { version: 3, payload: {} }).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ConflictError);
		expect((err as ConflictError).twinRowId).toBe(TWIN);
	});
});
