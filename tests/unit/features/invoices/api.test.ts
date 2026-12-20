/**
 * The invoices gateway: Go's path, the query it is handed (keyset cursor and all), and the sort read back beside the
 * page.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getInvoice, listInvoices } from '#lib/features/invoices/api.ts';
import { fakeInvoice, fakeInvoiceRow } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const json = (body: unknown) =>
	new Response(JSON.stringify(body), {
		status: 200,
		headers: { 'content-type': 'application/json' }
	});
const call = (f: ReturnType<typeof vi.fn>) => {
	const [url, init] = f.mock.calls[0] as [string, RequestInit];
	return { url: new URL(url, 'http://x'), init };
};

describe('the invoices list', () => {
	it('asks Go’s list with the filters and the cursor, and reads the sort back', async () => {
		const row = fakeInvoiceRow();
		const f = vi
			.fn()
			.mockResolvedValue(
				json({ items: [row], has_more: true, next_cursor: 'CUR-2', sort: 'issued_at:asc' })
			);
		vi.stubGlobal('fetch', f);
		const page = await listInvoices({
			status: 'overdue',
			issued_from: '2026-12-01',
			issued_to: '2026-12-19',
			sort: 'issued_at:asc',
			cursor: 'CUR-1',
			page_size: 50
		});
		const { url } = call(f);
		expect(url.pathname).toBe('/api/v1/orders/invoices');
		expect(Object.fromEntries(url.searchParams)).toEqual({
			status: 'overdue',
			issued_from: '2026-12-01',
			issued_to: '2026-12-19',
			sort: 'issued_at:asc',
			cursor: 'CUR-1',
			page_size: '50'
		});
		expect(page.items).toEqual([row]);
		expect(page.has_more).toBe(true);
		expect(page.next_cursor).toBe('CUR-2');
		expect(page.meta?.sort).toBe('issued_at:asc');
	});

	it('with no filters it asks Go’s own default page', async () => {
		const f = vi
			.fn()
			.mockResolvedValue(json({ items: [], has_more: false, sort: 'issued_at:desc' }));
		vi.stubGlobal('fetch', f);
		const page = await listInvoices();
		expect(Object.fromEntries(call(f).url.searchParams)).toEqual({});
		expect(page.items).toEqual([]);
		expect(page.meta?.sort).toBe('issued_at:desc');
	});
});

describe('one invoice', () => {
	it('is read by its own id, escaped into Go’s path', async () => {
		const f = vi
			.fn()
			.mockResolvedValue(json(fakeInvoice({ id: U(7), number_display: 'INV-2041' })));
		vi.stubGlobal('fetch', f);
		const invoice = await getInvoice(U(7));
		expect(invoice.id).toBe(U(7));
		expect(invoice.number_display).toBe('INV-2041');
		expect(call(f).url.pathname).toBe(`/api/v1/orders/invoices/${U(7)}`);
	});
});
