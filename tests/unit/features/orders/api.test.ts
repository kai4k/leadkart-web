/**
 * Orders gateway: Go's paths and bodies, and the answers a write gives. An order's child write (invoice, payment,
 * credit note) answers its own envelope to a caller who may read the order, else 204 once it committed (Go
 * `answerOrderChildWrite`, ADR 0074): that 204 is `null`, never a SchemaError a person would retry into a second
 * payment.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import {
	approveQuotation,
	confirmOrder,
	createQuotation,
	generateInvoice,
	getPricingRules,
	listWriteOffs,
	mintCreditNote,
	packOrder,
	postWriteOff,
	reverseRefund,
	reverseWriteOff,
	requestDiscountApproval,
	retryRestock,
	reverseCreditNote,
	retryStockReservation
} from '#lib/features/orders/api.ts';
import type { ApiError } from '#lib/api/api-errors.ts';
import { fake, fakeWriteOff } from '../../../support/fake/vitest.ts';
import {
	CreatedIdResponse,
	InvoiceOrderResponse,
	MintCreditNoteResponse,
	PostWriteOffResponse,
	QuotationPricingRulesDto
} from '../../../../src/lib/api/generated/openapi-zod.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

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

describe("an order's child writes (invoice, credit note)", () => {
	it('answers the invoice envelope, or null on a 204', async () => {
		answer(fake(InvoiceOrderResponse, { invoice_id: U(5), number_display: 'INV-2041' }));
		await expect(generateInvoice(U(1), 'c1')).resolves.toEqual({
			invoice_id: U(5),
			number_display: 'INV-2041'
		});
		answer(null, 204);
		await expect(generateInvoice(U(1), 'c1')).resolves.toBeNull();
	});

	it('mints a credit note by invoice line and taxable value, and reads a 204 as committed (null)', async () => {
		const req = { reason: 'Return', lines: [{ line: 1, taxable_value_paise: 2_000 }] };
		const f = answer(
			fake(MintCreditNoteResponse, { credit_note_id: U(7), number_display: 'CN-0007' }),
			201
		);
		await expect(mintCreditNote(U(1), req, 'c1')).resolves.toEqual({
			credit_note_id: U(7),
			number_display: 'CN-0007'
		});
		expect(bodyOf(f)).toEqual(req);
		answer(null, 204);
		await expect(mintCreditNote(U(1), req, 'c1')).resolves.toBeNull();
	});
});

describe('bodies are the generated requests', () => {
	it('a pack sends exactly what Go takes', async () => {
		const f = answer(null, 204);
		await packOrder(U(1), { carrier_name: 'DTDC', box_count: 1, weight_grams: 1000 }, 'c1');
		expect(bodyOf(f)).toEqual({ carrier_name: 'DTDC', box_count: 1, weight_grams: 1000 });
	});

	it("a create and an approval answer Go's own envelopes", async () => {
		answer({ quotation_id: U(8) }, 201);
		await expect(createQuotation({ customer_lead_id: U(4), items: [] })).resolves.toEqual({
			quotation_id: U(8)
		});
		answer({ order_id: U(9) });
		await expect(approveQuotation(U(8))).resolves.toEqual({ order_id: U(9) });
		answer({ order_id: 'not-a-uuid' });
		await expect(approveQuotation(U(8))).rejects.toThrow();
	});
});

describe('discount approvals and write-offs', () => {
	it('asks for a discount approval with the reason only', async () => {
		const f = answer(fake(CreatedIdResponse, { id: U(20) }), 201);
		await expect(requestDiscountApproval(U(8), 'A loyal customer')).resolves.toEqual({
			id: U(20)
		});
		expect(urlOf(f)).toBe(`/api/v1/orders/quotations/${U(8)}/discount-approvals`);
		expect(bodyOf(f)).toEqual({ reason: 'A loyal customer' });
	});

	it('posts a write-off as its amount and reason, and reads a 204 as committed (null)', async () => {
		const f = answer(fake(PostWriteOffResponse, { id: U(21), status: 'posted' }), 201);
		await expect(
			postWriteOff(U(1), { amount_paise: 4_500, reason: 'Short payment' }, 'c1')
		).resolves.toEqual({ id: U(21), status: 'posted' });
		expect(urlOf(f)).toBe(`/api/v1/orders/orders/${U(1)}/write-offs`);
		expect(bodyOf(f)).toEqual({ amount_paise: 4_500, reason: 'Short payment' });
		answer(null, 204);
		await expect(
			postWriteOff(U(1), { amount_paise: 4_500, reason: 'Short payment' }, 'c1')
		).resolves.toBeNull();
	});

	it('reverses a write-off and takes back a refund with the reason', async () => {
		let f = answer(fake(CreatedIdResponse, { id: U(22) }), 201);
		await reverseWriteOff(U(1), U(2), { reason: 'Posted by mistake' }, 'c1');
		expect(urlOf(f)).toBe(`/api/v1/orders/orders/${U(1)}/write-offs/${U(2)}/reversals`);
		expect(bodyOf(f)).toEqual({ reason: 'Posted by mistake' });
		f = answer(null, 204);
		await expect(reverseRefund(U(1), U(3), { reason: 'Never paid out' }, 'c2')).resolves.toBeNull();
		expect(urlOf(f)).toBe(`/api/v1/orders/orders/${U(1)}/payments/${U(3)}/reversals`);
	});

	it("reads the caller's own pricing rules (APR-I8)", async () => {
		const rules = fake(QuotationPricingRulesDto, {
			limit_bps: 500,
			discount_enabled: true,
			cap_bps: 1500,
			rate_override_allowed: false
		});
		const f = answer(rules);
		await expect(getPricingRules()).resolves.toEqual(rules);
		expect(urlOf(f)).toBe('/api/v1/orders/quotations/pricing-rules');
	});

	it("lists an order's write-offs, following every page Go says there is (APR-M11)", async () => {
		const w1 = fakeWriteOff({ order_id: U(1), amount_paise: 4_500 });
		const w2 = fakeWriteOff({ order_id: U(1), amount_paise: 500 });
		const f = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ items: [w1], has_more: true, next_cursor: 'c2' }), {
					status: 200,
					headers: { 'content-type': 'application/json' }
				})
			)
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ items: [w2], has_more: false }), {
					status: 200,
					headers: { 'content-type': 'application/json' }
				})
			);
		vi.stubGlobal('fetch', f);
		await expect(listWriteOffs(U(1))).resolves.toEqual([w1, w2]);
		expect(String(f.mock.calls[0]![0])).toBe(
			`/api/v1/orders/orders/${U(1)}/write-offs?page_size=200`
		);
		expect(String(f.mock.calls[1]![0])).toBe(
			`/api/v1/orders/orders/${U(1)}/write-offs?cursor=c2&page_size=200`
		);
	});
});

describe('a confirm refused for a short advance', () => {
	it('carries the amounts for its copy', async () => {
		answer({ error: 'advance_not_met', required_paise: 50_000, paid_paise: 10_000 }, 409);
		const e = await confirmOrder(U(1), {}, 'c1').catch((x: unknown) => x);
		expect((e as ApiError).copyValues).toMatchObject({ required: '₹500.00', paid: '₹100.00' });
	});
});

describe("an any_amount advance refused (Go's one-paisa sentinel)", () => {
	it('names no sum', async () => {
		answer({ error: 'advance_not_met', required_paise: 1, paid_paise: 0 }, 409);
		const e = (await confirmOrder(U(1), {}, 'c1').catch((x: unknown) => x)) as ApiError;
		expect(e.message).toBe('No advance has been received.');
		expect(
			get(_)('form.errors.belowAdvance', { values: { amount: e.copyValues!.required! } })
		).toBe('An advance amount is needed.');
	});
});

describe('a stock reservation tried again', () => {
	it('posts to the order with the command id', async () => {
		const f = answer(null, 204);
		await retryStockReservation(U(1), 'c0');
		expect(urlOf(f)).toContain(`/v1/orders/orders/${U(1)}/stock-reservations`);
	});
});

describe('the goods of a credit note tried again', () => {
	it('posts to the note, and a 204 is nothing to show', async () => {
		const f = answer(null, 204);
		await expect(retryRestock(U(7), 'c7')).resolves.toBeNull();
		expect(urlOf(f)).toContain(`/v1/orders/credit-notes/${U(7)}/restocks/retry`);
	});
});

describe('a credit note taken back', () => {
	it('posts the reason to the note, under the command id', async () => {
		const f = answer({ waiting: true }, 202);
		await expect(reverseCreditNote(U(7), { reason: 'Wrong bill' }, 'c8')).resolves.toEqual({
			waiting: true
		});
		expect(urlOf(f)).toContain(`/v1/orders/credit-notes/${U(7)}/reversals`);
	});
});
