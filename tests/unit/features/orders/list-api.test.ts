import { afterEach, describe, expect, it, vi } from 'vitest';
import { listOrders, listQuotations } from '#lib/features/orders/api.ts';
import { nextPageParam } from '#lib/api/pagination.ts';

afterEach(() => vi.unstubAllGlobals());

const TENANT = '11111111-1111-4111-8111-111111111111';
const LEAD = '22222222-2222-4222-8222-222222222222';

/** What Go's OrderDto emits (internal/orders/ports/dto.go): paise, `state`, omitzero fields left out. */
const GO_ORDER = {
	id: '33333333-3333-4333-8333-333333333333',
	tenant_id: TENANT,
	approved_quotation_id: '44444444-4444-4444-8444-444444444444',
	customer_lead_id: LEAD,
	state: 'packed',
	items: [
		{
			product_id: '55555555-5555-4555-8555-555555555555',
			sku: 'PARA-500',
			quantity: 10,
			unit_sale_paise: 9000,
			gst_rate_bps: 1200
		}
	],
	subtotal_paise: 90000,
	tax_paise: 10800,
	grand_total_paise: 100800,
	packed_at: '2026-11-26T11:00:00Z',
	created_at: '2026-11-26T10:00:00Z'
};

const GO_QUOTATION = {
	id: '66666666-6666-4666-8666-666666666666',
	tenant_id: TENANT,
	customer_lead_id: LEAD,
	state: 'draft',
	revision_number: 1,
	items: GO_ORDER.items,
	created_at: '2026-11-26T09:00:00Z'
};

function answer(body: unknown) {
	const fetchMock = vi.fn().mockResolvedValue(
		new Response(JSON.stringify(body), {
			status: 200,
			headers: { 'content-type': 'application/json' }
		})
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

describe('orders gateway: the list', () => {
	it("asks Go's /orders/orders with cursor, page_size and only the filters Go has", async () => {
		const fetchMock = answer({ items: [], has_more: false });
		await listOrders({
			cursor: 'abc',
			page_size: 25,
			status: 'packed',
			customer_lead_id: LEAD,
			placed_from: '2026-11-01',
			placed_to: '2026-11-26'
		});
		const url = new URL(String(fetchMock.mock.calls[0]![0]), 'http://x');
		expect(url.pathname).toBe('/api/v1/orders/orders');
		expect(Object.fromEntries(url.searchParams)).toEqual({
			cursor: 'abc',
			page_size: '25',
			status: 'packed',
			customer_lead_id: LEAD,
			placed_from: '2026-11-01',
			placed_to: '2026-11-26'
		});
	});

	it("parses Go's real page: items, has_more, next_cursor", async () => {
		answer({ items: [GO_ORDER], has_more: true, next_cursor: 'eyJz' });
		const page = await listOrders();
		expect(page.items[0]!.state).toBe('packed');
		expect(page.items[0]!.grand_total_paise).toBe(100800);
		expect(page.has_more).toBe(true);
		expect(page.next_cursor).toBe('eyJz');
	});

	it('the last page has no next_cursor, and the shared cursor rule stops there', async () => {
		answer({ items: [], has_more: false });
		const page = await listOrders();
		expect(nextPageParam(page, [], undefined, [undefined])).toBeUndefined();
	});
});

describe('orders gateway: the quotations list', () => {
	it("asks Go's /orders/quotations", async () => {
		const fetchMock = answer({ items: [], has_more: false });
		await listQuotations({ status: 'approved', page_size: 10 });
		const url = new URL(String(fetchMock.mock.calls[0]![0]), 'http://x');
		expect(url.pathname).toBe('/api/v1/orders/quotations');
		expect(Object.fromEntries(url.searchParams)).toEqual({ status: 'approved', page_size: '10' });
	});

	it("parses Go's QuotationDto page", async () => {
		answer({ items: [GO_QUOTATION], has_more: false });
		const page = await listQuotations();
		expect(page.items[0]!.state).toBe('draft');
		expect(page.items[0]!.revision_number).toBe(1);
		expect(page.items[0]!.items[0]!.sku).toBe('PARA-500');
	});
});
