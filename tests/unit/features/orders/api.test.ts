/**
 * Orders gateway: Go's paths and bodies, and the answers a write gives. An order's child write (invoice, payment,
 * credit note) answers its own envelope to a caller who may read the order, else 204 once it committed (Go
 * `answerOrderChildWrite`, ADR 0074): that 204 is `null`, never a SchemaError a person would retry into a second
 * payment.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	approveQuotation,
	createQuotation,
	generateInvoice,
	getPricingRules,
	listWriteOffs,
	mintCreditNote,
	packOrder,
	postWriteOff,
	recordOpeningPayment,
	recordPayment,
	recordTokenPayment,
	requestDiscountApproval
} from '#lib/features/orders/api.ts';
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

describe("an order's child writes (invoice, payment, credit note)", () => {
	it('answers the invoice envelope, or null on a 204', async () => {
		answer(fake(InvoiceOrderResponse, { invoice_id: U(5), number_display: 'INV-2041' }));
		await expect(generateInvoice(U(1))).resolves.toEqual({
			invoice_id: U(5),
			number_display: 'INV-2041'
		});
		answer(null, 204);
		await expect(generateInvoice(U(1))).resolves.toBeNull();
	});

	it("records a payment with Go's body, and reads a 204 as committed (null)", async () => {
		const f = answer({ payment_id: U(6) }, 201);
		await expect(
			recordPayment(U(1), { kind: 'full', method: 'neft', amount_paise: 90_000 })
		).resolves.toEqual({ payment_id: U(6) });
		expect(urlOf(f)).toContain(`/api/v1/orders/orders/${U(1)}/payments`);
		expect(bodyOf(f)).toEqual({ kind: 'full', method: 'neft', amount_paise: 90_000 });
		answer(null, 204);
		await expect(
			recordPayment(U(1), { kind: 'full', method: 'neft', amount_paise: 90_000 })
		).resolves.toBeNull();
	});

	it('records a receipt on an opening receivable (owed before LeadKart) on its own route', async () => {
		const f = answer({ payment_id: U(6) }, 201);
		await expect(
			recordOpeningPayment(U(1), { kind: 'full', method: 'upi', amount_paise: 20_000 })
		).resolves.toEqual({ payment_id: U(6) });
		expect(urlOf(f)).toContain(`/api/v1/orders/opening-receivables/${U(1)}/payments`);
		expect(bodyOf(f)).toEqual({ kind: 'full', method: 'upi', amount_paise: 20_000 });
	});

	it('mints a credit note by invoice line and taxable value, and reads a 204 as committed (null)', async () => {
		const req = { reason: 'Return', lines: [{ line: 1, taxable_value_paise: 2_000 }] };
		const f = answer(
			fake(MintCreditNoteResponse, { credit_note_id: U(7), number_display: 'CN-0007' }),
			201
		);
		await expect(mintCreditNote(U(1), req)).resolves.toEqual({
			credit_note_id: U(7),
			number_display: 'CN-0007'
		});
		expect(bodyOf(f)).toEqual(req);
		answer(null, 204);
		await expect(mintCreditNote(U(1), req)).resolves.toBeNull();
	});
});

describe('bodies are the generated requests', () => {
	it('a token payment and a pack send exactly what Go takes', async () => {
		let f = answer(null, 204);
		await recordTokenPayment(U(1), { method: 'upi', amount_paise: 50_000 });
		expect(urlOf(f)).toContain('/token-payment');
		expect(bodyOf(f)).toEqual({ method: 'upi', amount_paise: 50_000 });
		f = answer(null, 204);
		await packOrder(U(1), { carrier_name: 'DTDC', box_count: 1, weight_grams: 1000 });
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
			postWriteOff(U(1), { amount_paise: 4_500, reason: 'Short payment' })
		).resolves.toEqual({ id: U(21), status: 'posted' });
		expect(urlOf(f)).toBe(`/api/v1/orders/orders/${U(1)}/write-offs`);
		expect(bodyOf(f)).toEqual({ amount_paise: 4_500, reason: 'Short payment' });
		answer(null, 204);
		await expect(
			postWriteOff(U(1), { amount_paise: 4_500, reason: 'Short payment' })
		).resolves.toBeNull();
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
