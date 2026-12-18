/** The receipts gateway: the list in the sort asked, one record, cancelling, and the steps that wait for an event. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	cancelReceipt,
	dismissOrderEffect,
	getReceipt,
	listReceipts,
	retryReceipt,
	retryReceiptCancellation
} from '#lib/features/credit/api.ts';
import { fakeReceipt, fakeReceiptRow } from '../../../support/fake/vitest.ts';

const ID = '00000000-0000-4000-8000-000000000007';
const COMMAND = '00000000-0000-4000-8000-0000000000c1';

beforeEach(() => vi.useRealTimers());
afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json', ...headers }
	});
const answer = (...responses: Response[]) => {
	const f = vi.fn();
	for (const r of responses) f.mockResolvedValueOnce(r);
	vi.stubGlobal('fetch', f);
	return f;
};
const urlOf = (f: ReturnType<typeof vi.fn>, i = 0) =>
	new URL(String(f.mock.calls[i]![0]), 'http://x');
const initOf = (f: ReturnType<typeof vi.fn>, i = 0) => f.mock.calls[i]![1] as RequestInit;
const commandOf = (f: ReturnType<typeof vi.fn>) =>
	new Headers(initOf(f).headers).get('x-command-id');

describe('the receipts list', () => {
	it('asks for the sort, every repeated filter and the search, and reads the sort Go applied', async () => {
		const f = answer(
			json({ items: [fakeReceiptRow()], has_more: true, next_cursor: 'c2', sort: 'amount:desc' })
		);
		const page = await listReceipts({
			sort: 'amount:desc',
			status: ['held', 'pending'],
			method: ['upi'],
			received_from: '2026-12-01',
			q: 'RCT-00',
			customer_lead_id: ID,
			cursor: 'c1'
		});
		const q = urlOf(f).searchParams;
		expect(urlOf(f).pathname).toBe('/api/v1/orders/receipts');
		expect(q.get('sort')).toBe('amount:desc');
		expect(q.getAll('status')).toEqual(['held', 'pending']);
		expect(q.getAll('method')).toEqual(['upi']);
		expect(q.get('received_from')).toBe('2026-12-01');
		expect(q.get('q')).toBe('RCT-00');
		expect(q.get('customer_lead_id')).toBe(ID);
		expect(q.get('cursor')).toBe('c1');
		expect(page.has_more).toBe(true);
		expect(page.next_cursor).toBe('c2');
		expect(page.meta).toEqual({ sort: 'amount:desc' });
	});

	it('sends nothing for a filter that is not set', async () => {
		const f = answer(json({ items: [], has_more: false, sort: 'date:desc' }));
		await listReceipts({ status: [], q: '' });
		expect([...urlOf(f).searchParams.keys()]).toEqual([]);
	});
});

describe('one receipt', () => {
	it('is read by its id', async () => {
		const f = answer(json(fakeReceipt({ id: ID })));
		await expect(getReceipt(ID)).resolves.toMatchObject({ id: ID });
		expect(urlOf(f).pathname).toBe(`/api/v1/orders/receipts/${ID}`);
	});

	it('is cancelled with the choices sent whole and the command id of the press', async () => {
		const f = answer(json(fakeReceipt({ id: ID })));
		await cancelReceipt(ID, { reason: 'Wrong customer', order: 'keep' }, COMMAND);
		expect(urlOf(f).pathname).toBe(`/api/v1/orders/receipts/${ID}/cancellations`);
		expect(JSON.parse(String(initOf(f).body))).toEqual({ reason: 'Wrong customer', order: 'keep' });
		expect(commandOf(f)).toBe(COMMAND);
	});

	it('answers nothing for a caller who may not read it (204)', async () => {
		answer(new Response(null, { status: 204 }));
		await expect(cancelReceipt(ID, { reason: 'Wrong customer' }, COMMAND)).resolves.toBeNull();
	});
});

describe('a step that waits for an event', () => {
	it.each([
		['a stalled token', (c: string) => retryReceipt(ID, c), `/api/v1/orders/receipts/${ID}/retry`],
		[
			'a receipt cancel the order has not answered',
			(c: string) => retryReceiptCancellation(ID, c),
			`/api/v1/orders/receipts/${ID}/cancellations/retry`
		],
		[
			'a failed step, dismissed',
			(c: string) => dismissOrderEffect(ID, 'The customer settled it by phone', c),
			`/api/v1/orders/receipts/${ID}/effect-dismissals`
		]
	])('%s is a POST with its command id, answered with the receipt', async (_n, call, path) => {
		const f = answer(json(fakeReceipt({ id: ID })));
		await expect(call(COMMAND)).resolves.toMatchObject({ id: ID });
		expect(urlOf(f).pathname).toBe(path);
		expect(initOf(f).method).toBe('POST');
		expect(commandOf(f)).toBe(COMMAND);
	});

	it('sends the reason of a dismissal', async () => {
		const f = answer(json(fakeReceipt({ id: ID })));
		await dismissOrderEffect(ID, 'The customer settled it by phone', COMMAND);
		expect(JSON.parse(String(initOf(f).body))).toEqual({
			reason: 'The customer settled it by phone'
		});
	});

	it.each([
		['try again', (c: string) => retryReceipt(ID, c)],
		['try again on a cancel', (c: string) => retryReceiptCancellation(ID, c)],
		['dismiss', (c: string) => dismissOrderEffect(ID, 'A long enough reason', c)]
	])(
		'409 not_pending on %s is done: nothing is thrown and there is nothing to show',
		async (_n, call) => {
			answer(json({ error: 'not_pending' }, 409));
			await expect(call(COMMAND)).resolves.toBeNull();
		}
	);

	it('another refusal is still a refusal', async () => {
		answer(json({ error: 'receipt_not_found' }, 404));
		await expect(retryReceipt(ID, COMMAND)).rejects.toMatchObject({ status: 404 });
	});

	it('asks again with the same id when the first try is still being carried out', async () => {
		vi.useFakeTimers();
		const f = answer(
			json({ error: 'idempotency.in_progress' }, 409, { 'Retry-After': '1' }),
			json(fakeReceipt({ id: ID }))
		);
		const done = retryReceipt(ID, COMMAND);
		await vi.advanceTimersByTimeAsync(1000);
		await expect(done).resolves.toMatchObject({ id: ID });
		expect(f).toHaveBeenCalledTimes(2);
		expect(commandOf(f)).toBe(COMMAND);
		expect(new Headers(initOf(f, 1).headers).get('x-command-id')).toBe(COMMAND);
	});
});
