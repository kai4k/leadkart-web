/**
 * Orders and quotations as Go sends them: the generated contract. An order is made by approving a quotation, so there
 * is no order-create form; the state machine is Go's (`quotation_approved` > `token_paid` > `confirmed` > `packed` >
 * `invoiced` > `dispatched` > `delivered` > `complete`, and `cancelled` from any state that is not terminal).
 *
 * The request schemas are the FORMS (what a person types, in rupees); the gateway turns them into Go's bodies
 * (paise). A field Go does not send yet is marked `TODO(go-contract: <id>)` (lane B of `contract-requests.md`).
 */
import { z } from 'zod';
import {
	InvoiceDto,
	InvoiceOrderResponse,
	ListOrdersResponse as GoListOrdersResponse,
	ListPaymentsResponse,
	ListQuotationsResponse as GoListQuotationsResponse,
	MintCreditNoteResponse,
	OrderDto as GoOrder,
	type OrderLineItemDto,
	type PaymentDto,
	QuotationDto as GoQuotation,
	RecordPaymentResponse
} from '#lib/api/generated/index.ts';

// ── Records ─────────────────────────────────────────────────────────

/** TODO(go-contract: LB-7, LB-8): the customer's name and the human number ride on the record. */
const named = {
	customer_name: z.string().optional(),
	number_display: z.string().optional()
};

export const orderSchema = GoOrder.extend(named);
export type OrderDto = z.output<typeof orderSchema>;
export const quotationSchema = GoQuotation.extend(named);
export type QuotationDto = z.output<typeof quotationSchema>;

export const listOrdersResponseSchema = GoListOrdersResponse.extend({
	items: z.array(orderSchema)
});
export const listQuotationsResponseSchema = GoListQuotationsResponse.extend({
	items: z.array(quotationSchema)
});

export const orderStateSchema = GoOrder.shape.state;
export type OrderState = z.output<typeof orderStateSchema>;
export const quotationStateSchema = GoQuotation.shape.state;
export type QuotationState = z.output<typeof quotationStateSchema>;

export type LineItem = z.output<typeof OrderLineItemDto>;

export type Payment = z.output<typeof PaymentDto>;
export const listPaymentsSchema = ListPaymentsResponse;
export const invoiceSchema = InvoiceDto;
export type Invoice = z.output<typeof invoiceSchema>;
export const invoiceOrderResponseSchema = InvoiceOrderResponse;
export const recordPaymentResponseSchema = RecordPaymentResponse;
export const mintCreditNoteResponseSchema = MintCreditNoteResponse;

/** TODO(go-contract: LB-9): `GET /orders/orders/{id}/credit-notes` lists what was minted; Go only mints today. */
const creditNoteSchema = z.object({
	id: z.string(),
	order_id: z.string(),
	number_display: z.string(),
	reason: z.string(),
	amount_paise: z.number().int(),
	issued_at: z.string()
});
export type CreditNote = z.output<typeof creditNoteSchema>;
export const listCreditNotesSchema = z.object({ credit_notes: z.array(creditNoteSchema) });

/** What the order and quotation lists filter by (Go: newest first; no search, no totals). Dates are `YYYY-MM-DD`. */
interface ListRecordsParams {
	customer_lead_id?: string;
	placed_from?: string;
	placed_to?: string;
}
export interface ListOrdersParams extends ListRecordsParams {
	status?: OrderState;
}
export interface ListQuotationsParams extends ListRecordsParams {
	status?: QuotationState;
}

// ── Forms: money is typed in rupees and sent in paise ───────────────

const rupees = z.number().positive('form.required').max(10_000_000);

/** One line of a quotation as the editor holds it: a product, how many, and the price per unit in rupees. */
const quotationLineSchema = z.object({
	product_id: z.string().min(1),
	sku: z.string().min(1),
	description: z.string().optional(),
	quantity: z.number().int().min(1, 'form.required').max(1_000_000),
	unit_sale_rupees: rupees,
	unit_mrp_rupees: z.number().min(0).optional(),
	gst_rate_bps: z.number().int().min(0).max(10_000)
});
export type QuotationLineForm = z.output<typeof quotationLineSchema>;

const quotationLinesSchema = z.array(quotationLineSchema).min(1, 'form.required');

export const createQuotationSchema = z.object({
	customer_lead_id: z.string().min(1, 'form.required'),
	items: quotationLinesSchema,
	note: z.string().max(1000).optional()
});

export const reviseQuotationSchema = z.object({
	items: quotationLinesSchema,
	note: z.string().max(1000).optional()
});

export const reasonSchema = z.object({
	reason: z.string().trim().min(1, 'form.errors.reasonRequired').max(1000)
});

export const PAYMENT_METHODS = [
	'upi',
	'neft',
	'rtgs',
	'imps',
	'cheque',
	'cash',
	'card_offline'
] as const;
const paymentMethodSchema = z.enum(PAYMENT_METHODS);

/** A receipt: the token on a quoted order, or the balance (full) after delivery. */
export const recordPaymentSchema = z.object({
	method: paymentMethodSchema,
	amount_rupees: rupees,
	external_reference: z.string().max(100).optional(),
	notes: z.string().max(2000).optional()
});

/** Pack: carrier, boxes, weight (kilograms typed, grams sent) and a delivery date that is in the future. */
export const packOrderSchema = z.object({
	carrier_name: z.string().trim().min(1, 'form.required').max(200),
	box_count: z.number().int().min(1, 'form.required').max(10_000),
	weight_kg: z.number().positive('form.required').max(100_000),
	expected_delivery_date: z.string().optional()
});
export type PackOrderForm = z.output<typeof packOrderSchema>;

export const creditNoteFormSchema = z.object({
	reason: z.string().trim().min(1, 'form.errors.reasonRequired').max(1000),
	amount_rupees: rupees
});
