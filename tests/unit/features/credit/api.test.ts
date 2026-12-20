/** The credit gateway: the open bills of a party (every page, held bills left out) and the receipt's command id. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { listOpenBills, recordReceipt } from '#lib/features/credit/api.ts';
import { fakeCreatedNumber, fakePayable, fakeReceivable } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const pages = (...bodies: unknown[]) => {
	const f = vi.fn();
	for (const b of bodies) f.mockResolvedValueOnce(json(b));
	vi.stubGlobal('fetch', f);
	return f;
};
const urlOf = (f: ReturnType<typeof vi.fn>, i: number) =>
	new URL(String(f.mock.calls[i]![0]), 'http://x');

describe('open bills', () => {
	it('a supplier’s: follows next_cursor to the end, drops a bill held for review and one owing nothing', async () => {
		const f = pages(
			{
				items: [
					fakePayable({
						id: '00000000-0000-4000-8000-000000000001',
						review: 'ok',
						outstanding_paise: 500
					}),
					fakePayable({
						id: '00000000-0000-4000-8000-000000000002',
						review: 'needs_review',
						outstanding_paise: 900
					})
				],
				sort: 'date:desc',
				has_more: true,
				next_cursor: 'page2'
			},
			{
				items: [
					fakePayable({
						id: '00000000-0000-4000-8000-000000000003',
						kind: 'opening_bill',
						review: 'ok',
						outstanding_paise: 700
					}),
					fakePayable({
						id: '00000000-0000-4000-8000-000000000004',
						review: 'ok',
						outstanding_paise: 0
					})
				],
				sort: 'date:desc',
				has_more: false
			}
		);
		const bills = await listOpenBills('supplier', '00000000-0000-4000-8000-0000000000aa');
		expect(f).toHaveBeenCalledTimes(2);
		expect(urlOf(f, 0).pathname).toBe('/api/v1/purchase/payables');
		expect(urlOf(f, 0).searchParams.get('supplier_id')).toBe(
			'00000000-0000-4000-8000-0000000000aa'
		);
		expect(urlOf(f, 0).searchParams.get('page_size')).toBe('200');
		expect(urlOf(f, 1).searchParams.get('cursor')).toBe('page2');
		expect(bills.map((b) => [b.id.slice(-1), b.kind])).toEqual([
			['1', 'bill'],
			['3', 'opening']
		]);
	});

	it('a customer’s: invoices and opening bills still owing, on their issue day', async () => {
		const f = pages({
			items: [
				fakeReceivable({
					document_kind: 'invoice',
					document_id: '00000000-0000-4000-8000-000000000001',
					issued_at: '2026-11-03T08:00:00+05:30',
					outstanding_paise: 4000
				}),
				fakeReceivable({
					document_kind: 'opening',
					document_id: '00000000-0000-4000-8000-000000000002',
					outstanding_paise: 0
				})
			],
			sort: 'date:desc',
			has_more: false
		});
		const bills = await listOpenBills('customer', '00000000-0000-4000-8000-0000000000bb');
		expect(urlOf(f, 0).pathname).toBe('/api/v1/orders/receivables');
		expect(urlOf(f, 0).searchParams.get('customer_lead_id')).toBe(
			'00000000-0000-4000-8000-0000000000bb'
		);
		expect(bills).toHaveLength(1);
		expect(bills[0]).toMatchObject({
			kind: 'invoice',
			bill_date: '2026-11-03',
			outstanding_paise: 4000
		});
	});

	it('a customer’s invoice of a cancelled order still settling is not offered (Go refuses it: 409 order_settling)', async () => {
		pages({
			items: [
				fakeReceivable({
					document_id: '00000000-0000-4000-8000-000000000001',
					outstanding_paise: 4000,
					settling: true
				}),
				fakeReceivable({
					document_id: '00000000-0000-4000-8000-000000000002',
					outstanding_paise: 5000,
					settling: false
				})
			],
			sort: 'date:desc',
			has_more: false
		});
		const bills = await listOpenBills('customer', '00000000-0000-4000-8000-0000000000bb');
		expect(bills.map((b) => b.id.slice(-1))).toEqual(['2']);
	});

	it('a read that cannot reach the end is a failure, never a shorter list', async () => {
		const same = { items: [], sort: 'date:desc', has_more: true, next_cursor: 'same' };
		pages(same, same, same);
		await expect(
			listOpenBills('supplier', '00000000-0000-4000-8000-0000000000aa')
		).rejects.toThrow();
	});
});

describe('a receipt', () => {
	it('carries the command id the caller gave it', async () => {
		const f = vi.fn().mockResolvedValue(json(fakeCreatedNumber({}, { lenient: true }), 201));
		vi.stubGlobal('fetch', f);
		await recordReceipt(
			{
				customer_lead_id: '00000000-0000-4000-8000-0000000000bb',
				amount_paise: 100,
				method: 'upi',
				received_on: '2026-12-01'
			},
			'3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b'
		);
		const init = f.mock.calls[0]![1] as RequestInit;
		expect(new Headers(init.headers).get('x-command-id')).toBe(
			'3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b'
		);
		expect(urlOf(f, 0).pathname).toBe('/api/v1/orders/receipts');
	});
});
