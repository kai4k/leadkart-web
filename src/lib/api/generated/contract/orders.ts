/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `orders` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './common';

export const QuotationLineRequest = /*#__PURE__*/ z.object({
	product_id: z.string().uuid(),
	quantity: z.number().int().gte(1),
	discount_bps: z.number().int().gte(0).lte(9999).optional(),
	unit_rate_paise: z.number().int().gte(1).optional()
});
export const CreateQuotationRequest = /*#__PURE__*/ z.object({
	customer_lead_id: z.string().uuid(),
	items: z.array(QuotationLineRequest).max(200),
	note: z.string().optional(),
	credit_terms_days: z.number().int().gte(0).lte(365).optional()
});
export const CreateQuotationResponse = /*#__PURE__*/ z
	.object({ quotation_id: z.string().uuid() })
	.passthrough();
export const OrderLineItemDto = /*#__PURE__*/ z
	.object({
		product_id: z.string().uuid(),
		sku: z.string(),
		description: z.string().optional(),
		quantity: z.number().int().gte(1),
		unit_mrp_paise: z.number().int().gte(0).optional(),
		list_rate_paise: z.number().int().gte(0).optional(),
		discount_bps: z.number().int().gte(0).lte(9999),
		unit_sale_paise: z.number().int().gte(1),
		gst_rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800), z.literal(4000)]),
		hsn: z.string().optional(),
		rate_overridden: z.boolean().optional()
	})
	.passthrough();
export const QuotationDiscount = /*#__PURE__*/ z
	.object({
		bps: z.number().int(),
		limit_bps: z.number().int(),
		approval: z
			.object({
				request_id: z.string().uuid(),
				state: z.enum(['pending', 'approved', 'rejected', 'withdrawn', 'superseded']),
				decision_reason: z.string().optional()
			})
			.passthrough()
			.optional()
	})
	.passthrough();
export const QuotationDto = /*#__PURE__*/ z
	.object({
		subtotal_paise: z.number().int(),
		tax_paise: z.number().int(),
		grand_total_paise: z.number().int(),
		place_of_supply: z.string().regex(/^[0-9]{2}$/),
		company_state_code: z.string().regex(/^[0-9]{2}$/),
		cgst_paise: z.number().int().gte(0),
		sgst_paise: z.number().int().gte(0),
		igst_paise: z.number().int().gte(0),
		round_off_paise: z.number().int().gte(-50).lte(50),
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		number_display: z.string(),
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		customer_phone_e164: z.string().optional(),
		state: z.enum(['draft', 'approved', 'rejected']),
		revision_number: z.number().int(),
		items: z.array(OrderLineItemDto),
		rejection_reason: z.string().optional(),
		created_at: z.string().datetime({ offset: true }),
		discount: QuotationDiscount.optional(),
		credit_terms_days: z.number().int().gte(0).lte(365).optional()
	})
	.passthrough();
export const ListQuotationsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(QuotationDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const ReviseQuotationRequest = /*#__PURE__*/ z.object({
	items: z.array(QuotationLineRequest).max(200),
	note: z.string().optional(),
	credit_terms_days: z.number().int().gte(0).lte(365).optional()
});
export const ApproveQuotationResponse = /*#__PURE__*/ z
	.object({ order_id: z.string().uuid() })
	.passthrough();
export const QuotationPricingRulesDto = /*#__PURE__*/ z
	.object({
		limit_bps: z.number().int(),
		discount_enabled: z.boolean(),
		cap_bps: z.number().int(),
		rate_override_allowed: z.boolean()
	})
	.passthrough();
export const RequestDiscountApprovalRequest = /*#__PURE__*/ z
	.object({ reason: z.string().min(10).max(1000) })
	.passthrough();
export const CreatedIdResponse = /*#__PURE__*/ z.object({ id: z.string().uuid() }).passthrough();
export const ApprovalDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		kind: z.enum(['discount', 'write_off']),
		state: z.enum(['pending', 'approved', 'rejected', 'withdrawn', 'superseded']),
		ref: z.string(),
		quotation_id: z.string().uuid().optional(),
		revision_number: z.number().int().optional(),
		order_id: z.string().uuid().optional(),
		invoice_id: z.string().uuid().optional(),
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		value: z.number().int(),
		limit: z.number().int(),
		requester_membership_id: z.string().uuid(),
		requester_name: z.string(),
		reason: z.string(),
		decided_by_membership_id: z.string().uuid().optional(),
		decided_by_name: z.string().optional(),
		decided_at: z.string().datetime({ offset: true }).optional(),
		decision_reason: z.string().optional(),
		write_off_id: z.string().uuid().optional(),
		created_at: z.string().datetime({ offset: true }),
		can_decide: z.boolean(),
		can_withdraw: z.boolean()
	})
	.passthrough();
export const ListApprovalsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(ApprovalDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const RejectApprovalRequest = /*#__PURE__*/ z
	.object({ reason: z.string().min(1).max(1000) })
	.passthrough();
export const RejectQuotationRequest = /*#__PURE__*/ z
	.object({ reason: z.string().min(1) })
	.passthrough();
export const ReceivableDto = /*#__PURE__*/ z
	.object({
		invoice_id: z.string().uuid(),
		order_id: z.string().uuid(),
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		customer_phone_e164: z.string(),
		invoice_number: z.string(),
		issued_at: z.string().datetime({ offset: true }),
		due_on: z.string(),
		status: z.enum(['paid', 'not_due', 'due_soon', 'due_today', 'overdue']),
		days_past_due: z.number().int().gte(0),
		bucket: z.enum(['not_due', '1-30', '31-60', '61-90', '90+']),
		billed_paise: z.number().int(),
		received_paise: z.number().int(),
		credited_paise: z.number().int(),
		written_off_paise: z.number().int(),
		charges_paise: z.number().int().gte(0),
		outstanding_paise: z.number().int(),
		in_cheques_paise: z.number().int(),
		last_reminded_at: z.union([z.string(), z.null()])
	})
	.passthrough();
export const ListReceivablesResponse = /*#__PURE__*/ z
	.object({
		items: z.array(ReceivableDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PaymentReminderDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		channel: z.enum(['whatsapp', 'call', 'email', 'visit', 'other']),
		note: z.string(),
		reminded_by: z.string().uuid(),
		reminded_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const ReceivableDetailDto = /*#__PURE__*/ ReceivableDto.and(
	z.object({ reminders: z.array(PaymentReminderDto) }).passthrough()
);
export const ChangeDueDateRequest = /*#__PURE__*/ z
	.object({ due_on: z.string(), reason: z.string().min(1).max(500) })
	.passthrough();
export const LogReminderRequest = /*#__PURE__*/ z
	.object({
		channel: z.enum(['whatsapp', 'call', 'email', 'visit', 'other']),
		note: z.string().max(500).optional()
	})
	.passthrough();
export const DepositSlipChequeDto = /*#__PURE__*/ z
	.object({
		cheque_id: z.string().uuid(),
		number: z.string(),
		drawee_bank: z.string(),
		drawer_name: z.string(),
		cheque_date: z.string(),
		state: z.enum(['in_hand', 'deposited', 'cleared', 'bounced', 'returned', 'settled']),
		amount_paise: z.number().int()
	})
	.passthrough();
export const DepositSlipDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number_display: z.string(),
		bank_account_id: z.string().uuid(),
		bank_label: z.string(),
		state: z.enum(['draft', 'deposited']),
		deposit_on: z.string().nullable(),
		cheque_count: z.number().int(),
		total_paise: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true }),
		cheques: z.array(DepositSlipChequeDto).optional()
	})
	.passthrough();
export const ListDepositSlipsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(DepositSlipDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const CreateDepositSlipRequest = /*#__PURE__*/ z
	.object({ bank_account_id: z.string().uuid(), cheque_ids: z.array(z.string().uuid()).min(1) })
	.passthrough();
export const SetDepositSlipChequesRequest = /*#__PURE__*/ z
	.object({ cheque_ids: z.array(z.string().uuid()).min(1) })
	.passthrough();
export const DepositSlipDayRequest = /*#__PURE__*/ z
	.object({
		deposit_on: z.string(),
		cleared_on: z.string(),
		except_cheque_ids: z.array(z.string().uuid())
	})
	.partial()
	.passthrough();
export const CustomerAccountRowDto = /*#__PURE__*/ z
	.object({
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		outstanding_paise: z.number().int().gte(0),
		overdue_paise: z.number().int().gte(0),
		oldest_due_on: z.union([z.string(), z.null()]),
		terms_days: z.union([z.number(), z.null()]),
		effective_terms_days: z.number().int().gte(0).lte(365),
		limit_paise: z.union([z.number(), z.null()]),
		effective_limit_paise: z.number().int().gte(0),
		hold: z.enum(['auto', 'on', 'off']),
		hold_reason: z.string(),
		version: z.number().int().gte(0)
	})
	.passthrough();
export const ListCustomerAccountsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(CustomerAccountRowDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const CustomerAccountDto = /*#__PURE__*/ z
	.object({
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		terms_days: z.number().int().gte(0).lte(365).nullable(),
		effective_terms_days: z.number().int(),
		limit_paise: z.number().int().gte(0).nullable(),
		effective_limit_paise: z.number().int(),
		default_terms_days: z.number().int(),
		default_limit_paise: z.number().int(),
		hold: z.enum(['auto', 'on', 'off']),
		hold_reason: z.string(),
		version: z.number().int(),
		exposure_paise: z.number().int(),
		overdue_paise: z.number().int(),
		oldest_due_on: z.string().nullable(),
		state: z.enum(['ok', 'over_limit', 'overdue', 'on_hold'])
	})
	.passthrough();
export const SetCustomerAccountRequest = /*#__PURE__*/ z
	.object({
		terms_days: z.number().int().gte(0).lte(365).nullish(),
		limit_paise: z.number().int().gte(0).nullish(),
		hold: z.enum(['auto', 'on', 'off']),
		hold_reason: z.string().max(300).optional(),
		reason: z.string().min(1).max(300),
		expected_version: z.number().int()
	})
	.passthrough();
export const ChequeAllocationDto = /*#__PURE__*/ z
	.object({
		order_id: z.string().uuid(),
		amount_paise: z.number().int().gte(1),
		order_number: z.string().optional(),
		invoice_number: z.string().optional()
	})
	.passthrough();
export const ChequeReturnDto = /*#__PURE__*/ z
	.object({
		presentation: z.number().int().gte(1),
		reason: z.enum([
			'insufficient_funds',
			'exceeds_arrangement',
			'payment_stopped',
			'account_closed',
			'signature_mismatch',
			'technical'
		]),
		s138_eligible: z.boolean(),
		memo_received_on: z.string(),
		bank_charge_paise: z.number().int(),
		customer_charge_paise: z.number().int(),
		charged_order_id: z.union([z.string(), z.null()]),
		notice_sent_on: z.union([z.string(), z.null()]),
		notice_served_on: z.union([z.string(), z.null()]),
		settled_on: z.union([z.string(), z.null()]),
		complaint_filed_on: z.union([z.string(), z.null()])
	})
	.passthrough();
export const ChequeLegalDto = /*#__PURE__*/ z
	.object({
		stage: z.enum([
			'not_eligible',
			'notice_pending',
			'awaiting_service',
			'payment_window',
			'complaint_window',
			'complaint_filed',
			'settled',
			'lapsed'
		]),
		notice_due_by: z.union([z.string(), z.null()]),
		payment_due_by: z.union([z.string(), z.null()]),
		complaint_from: z.union([z.string(), z.null()]),
		complaint_by: z.union([z.string(), z.null()]),
		next_deadline: z.union([z.string(), z.null()]),
		next_deadline_of: z.enum(['', 'notice', 'payment', 'complaint']),
		days_left: z.union([z.number(), z.null()])
	})
	.passthrough();
export const ChequeDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		number: z.string().regex(/^[0-9]{6}$/),
		drawee_bank: z.string(),
		drawee_ifsc: z.string(),
		drawee_micr: z.string(),
		drawer_name: z.string(),
		amount_paise: z.number().int(),
		cheque_date: z.string(),
		received_on: z.string(),
		state: z.enum(['in_hand', 'deposited', 'cleared', 'bounced', 'returned', 'settled']),
		presentations: z.number().int().gte(1),
		post_dated: z.boolean(),
		stale_on: z.string(),
		days_to_date: z.number().int(),
		days_to_stale: z.number().int(),
		deposited_on: z.union([z.string(), z.null()]),
		cleared_on: z.union([z.string(), z.null()]),
		bounced_on: z.union([z.string(), z.null()]),
		returned_on: z.union([z.string(), z.null()]),
		returned_reason: z.string(),
		notes: z.string(),
		unallocated_paise: z.number().int(),
		allocations: z.array(ChequeAllocationDto),
		returns: z.array(ChequeReturnDto),
		legal: z.union([ChequeLegalDto, z.null()])
	})
	.passthrough();
export const ListChequesResponse = /*#__PURE__*/ z
	.object({ items: z.array(ChequeDto), has_more: z.boolean(), next_cursor: z.string().optional() })
	.passthrough();
export const RecordChequeRequest = /*#__PURE__*/ z
	.object({
		customer_lead_id: z.string().uuid(),
		number: z.string().regex(/^[0-9]{6}$/),
		drawee_bank: z.string().max(100),
		drawee_ifsc: z
			.string()
			.regex(/^([A-Z]{4}0[A-Z0-9]{6})?$/)
			.optional(),
		drawee_micr: z
			.string()
			.regex(/^([0-9]{9})?$/)
			.optional(),
		drawer_name: z.string().max(150),
		amount_paise: z.number().int().gte(1),
		cheque_date: z.string(),
		received_on: z.string().optional(),
		notes: z.string().max(500).optional(),
		allocations: z.array(ChequeAllocationDto).optional()
	})
	.passthrough();
export const ChequeSeriesItem = /*#__PURE__*/ z
	.object({
		number: z.string().regex(/^[0-9]{6}$/),
		cheque_date: z.string(),
		amount_paise: z.number().int().gte(1),
		allocations: z.array(ChequeAllocationDto).optional()
	})
	.passthrough();
export const RecordChequeSeriesRequest = /*#__PURE__*/ z
	.object({
		customer_lead_id: z.string().uuid(),
		drawee_bank: z.string().max(100),
		drawee_ifsc: z
			.string()
			.regex(/^([A-Z]{4}0[A-Z0-9]{6})?$/)
			.optional(),
		drawee_micr: z
			.string()
			.regex(/^([0-9]{9})?$/)
			.optional(),
		drawer_name: z.string().max(150),
		received_on: z.string().optional(),
		notes: z.string().max(500).optional(),
		cheques: z.array(ChequeSeriesItem).min(1).max(24)
	})
	.passthrough();
export const RecordChequeSeriesResponse = /*#__PURE__*/ z
	.object({ ids: z.array(z.string().uuid()) })
	.passthrough();
export const SetChequeAllocationsRequest = /*#__PURE__*/ z
	.object({ allocations: z.array(ChequeAllocationDto) })
	.passthrough();
export const ChequeDayRequest = /*#__PURE__*/ z.object({ on: z.string() }).partial().passthrough();
export const BounceChequeRequest = /*#__PURE__*/ z
	.object({
		on: z.string().optional(),
		reason: z.enum([
			'insufficient_funds',
			'exceeds_arrangement',
			'payment_stopped',
			'account_closed',
			'signature_mismatch',
			'technical'
		]),
		memo_received_on: z.string().optional(),
		bank_charge_paise: z.number().int().gte(0).optional(),
		customer_charge_paise: z.number().int().gte(0).optional(),
		charged_order_id: z.string().uuid().optional()
	})
	.passthrough();
export const ReturnChequeRequest = /*#__PURE__*/ z
	.object({ on: z.string().optional(), reason: z.string().min(1).max(300) })
	.passthrough();
export const ChequeNoticeRequest = /*#__PURE__*/ z
	.object({ sent_on: z.string(), served_on: z.string() })
	.partial()
	.passthrough();
export const ChequeComplaintRequest = /*#__PURE__*/ z
	.object({ filed_on: z.string() })
	.partial()
	.passthrough();
export const OrderReceivableDto = /*#__PURE__*/ z
	.object({
		billed_paise: z.number().int(),
		received_paise: z.number().int(),
		credited_paise: z.number().int(),
		written_off_paise: z.number().int(),
		charges_paise: z.number().int().gte(0),
		outstanding_paise: z.number().int()
	})
	.passthrough();
export const OrderDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		number_display: z.string(),
		approved_quotation_id: z.string().uuid(),
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		customer_phone_e164: z.string().optional(),
		state: z.enum([
			'quotation_draft',
			'quotation_approved',
			'token_paid',
			'confirmed',
			'packed',
			'invoiced',
			'dispatched',
			'delivered',
			'complete',
			'cancelled'
		]),
		items: z.array(OrderLineItemDto),
		subtotal_paise: z.number().int(),
		tax_paise: z.number().int(),
		grand_total_paise: z.number().int(),
		place_of_supply: z.string().regex(/^[0-9]{2}$/),
		company_state_code: z.string().regex(/^[0-9]{2}$/),
		cgst_paise: z.number().int().gte(0),
		sgst_paise: z.number().int().gte(0),
		igst_paise: z.number().int().gte(0),
		round_off_paise: z.number().int().gte(-50).lte(50),
		invoice_id: z.string().uuid().optional(),
		consignment_note_id: z.string().uuid().optional(),
		confirmed_at: z.string().datetime({ offset: true }).optional(),
		packed_at: z.string().datetime({ offset: true }).optional(),
		invoiced_at: z.string().datetime({ offset: true }).optional(),
		dispatched_at: z.string().datetime({ offset: true }).optional(),
		delivered_at: z.string().datetime({ offset: true }).optional(),
		completed_at: z.string().datetime({ offset: true }).optional(),
		cancelled_at: z.string().datetime({ offset: true }).optional(),
		cancellation_reason: z.string().optional(),
		created_at: z.string().datetime({ offset: true }),
		receivable: OrderReceivableDto.optional(),
		credit_terms_days: z.number().int().gte(0).lte(365).optional(),
		credit_override: z
			.object({
				by_membership_id: z.string().uuid(),
				by_name: z.string(),
				reason: z.string(),
				at: z.string().datetime({ offset: true })
			})
			.passthrough()
			.optional(),
		credit_warnings: z.array(z.enum(['over_limit', 'overdue', 'on_hold'])).optional()
	})
	.passthrough();
export const ListOrdersResponse = /*#__PURE__*/ z
	.object({ items: z.array(OrderDto), has_more: z.boolean(), next_cursor: z.string().optional() })
	.passthrough();
export const RecordTokenPaymentRequest = /*#__PURE__*/ z
	.object({
		method: z.enum(['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card_offline']),
		amount_paise: z.number().int().gte(1),
		external_reference: z.string().optional(),
		notes: z.string().optional()
	})
	.passthrough();
export const ConfirmOrderRequest = /*#__PURE__*/ z
	.object({
		credit_override_reason: z.string().min(1).max(300),
		credit_terms_days: z.number().int().gte(0).lte(365)
	})
	.partial()
	.passthrough();
export const PackOrderRequest = /*#__PURE__*/ z
	.object({
		carrier_name: z.string().min(1),
		box_count: z.number().int().gte(1),
		weight_grams: z.number().int().gte(1),
		expected_delivery_at: z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
export const InvoiceTaxLineDto = /*#__PURE__*/ z
	.object({
		hsn_code: z.string().min(4),
		uqc: z.literal('PAC'),
		quantity: z.number().int().gte(1),
		gst_rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800), z.literal(4000)]),
		taxable_value_paise: z.number().int().gte(0),
		cgst_paise: z.number().int().gte(0),
		sgst_paise: z.number().int().gte(0),
		igst_paise: z.number().int().gte(0),
		tax_amount_paise: z.number().int().gte(0)
	})
	.passthrough();
export const InvoiceDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		order_id: z.string().uuid(),
		number_display: z.string(),
		items: z.array(OrderLineItemDto),
		subtotal_paise: z.number().int(),
		tax_paise: z.number().int(),
		grand_total_paise: z.number().int(),
		place_of_supply: z.string().regex(/^[0-9]{2}$/),
		company_state_code: z.string().regex(/^[0-9]{2}$/),
		cgst_paise: z.number().int().gte(0),
		sgst_paise: z.number().int().gte(0),
		igst_paise: z.number().int().gte(0),
		round_off_paise: z.number().int().gte(-50).lte(50),
		tax_lines: z.array(InvoiceTaxLineDto),
		issued_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const InvoiceOrderResponse = /*#__PURE__*/ z
	.object({ invoice_id: z.string().uuid(), number_display: z.string() })
	.passthrough();
export const CancelOrderRequest = /*#__PURE__*/ z
	.object({ reason: z.string().min(1) })
	.passthrough();
export const PaymentDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		order_id: z.string().uuid(),
		kind: z.enum(['token', 'full', 'refund', 'cheque_return']),
		method: z.enum(['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card_offline']),
		amount_paise: z.number().int(),
		external_reference: z.string().optional(),
		received_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const ListPaymentsResponse = /*#__PURE__*/ z
	.object({ payments: z.array(PaymentDto) })
	.passthrough();
export const RecordPaymentRequest = /*#__PURE__*/ z
	.object({
		kind: z.enum(['token', 'full', 'refund']),
		method: z.enum(['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card_offline']),
		amount_paise: z.number().int().gte(1),
		external_reference: z.string().optional(),
		notes: z.string().optional(),
		received_at: z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
export const RecordPaymentResponse = /*#__PURE__*/ z
	.object({ payment_id: z.string().uuid() })
	.passthrough();
export const CreditNoteLineDto = /*#__PURE__*/ z
	.object({
		line: z.number().int().gte(0),
		product_id: z.string().uuid(),
		hsn_code: z.string().min(4),
		gst_rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800), z.literal(4000)]),
		taxable_value_paise: z.number().int().gte(1),
		cgst_paise: z.number().int().gte(0),
		sgst_paise: z.number().int().gte(0),
		igst_paise: z.number().int().gte(0)
	})
	.passthrough();
export const CreditNoteDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		order_id: z.string().uuid(),
		invoice_id: z.string().uuid(),
		number_display: z.string(),
		kind: z.enum(['credit_note', 'cancellation_note']),
		reason: z.string(),
		taxable_value_paise: z.number().int().gte(1),
		cgst_paise: z.number().int().gte(0),
		sgst_paise: z.number().int().gte(0),
		igst_paise: z.number().int().gte(0),
		round_off_paise: z.number().int().gte(-50).lte(50),
		amount_paise: z.number().int(),
		lines: z.array(CreditNoteLineDto).min(1),
		issued_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const ListCreditNotesResponse = /*#__PURE__*/ z
	.object({ credit_notes: z.array(CreditNoteDto) })
	.passthrough();
export const MintCreditNoteRequest = /*#__PURE__*/ z
	.object({
		reason: z.string().min(1),
		lines: z
			.array(
				z
					.object({ line: z.number().int().gte(0), taxable_value_paise: z.number().int().gte(1) })
					.passthrough()
			)
			.min(1)
	})
	.passthrough();
export const MintCreditNoteResponse = /*#__PURE__*/ z
	.object({ credit_note_id: z.string().uuid(), number_display: z.string() })
	.passthrough();
export const SalesTargetProduct = /*#__PURE__*/ z
	.object({
		product_id: z.string().uuid(),
		name: z.string().optional(),
		target_qty: z.number().int(),
		sold_qty: z.number().int()
	})
	.passthrough();
export const SalesTargetNode = /*#__PURE__*/ z
	.object({
		membership_id: z.string().uuid(),
		person_id: z.string().uuid(),
		name: z.string(),
		active: z.boolean(),
		reports_to: z.string().uuid().optional(),
		depth: z.number().int(),
		target_paise: z.union([z.number(), z.null()]),
		achieved_paise: z.number().int(),
		team_target_paise: z.union([z.number(), z.null()]),
		team_achieved_paise: z.number().int(),
		version: z.number().int(),
		products: z.array(SalesTargetProduct),
		can_set: z.boolean()
	})
	.passthrough();
export const SalesTargetsResponse = /*#__PURE__*/ z
	.object({
		basis: z.enum(['billed', 'booked']),
		from: z.string(),
		to: z.string(),
		as_of: z.string().datetime({ offset: true }),
		current_period: z.string(),
		current_day: z.number().int().gte(1).lte(31),
		may_edit_past: z.boolean(),
		nodes: z.array(SalesTargetNode)
	})
	.passthrough();
export const SetSalesTargetLine = /*#__PURE__*/ z
	.object({ product_id: z.string().uuid(), quantity: z.number().int().gte(1) })
	.passthrough();
export const SetSalesTargetMonthPlan = /*#__PURE__*/ z
	.object({
		period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
		membership_id: z.string().uuid(),
		value_paise: z.union([z.number(), z.null()]).optional(),
		lines: z.array(SetSalesTargetLine).max(200).optional(),
		expected_version: z.number().int().gte(0)
	})
	.passthrough();
export const SetSalesTargetMonthsRequest = /*#__PURE__*/ z
	.object({
		reason: z.string().max(500).optional(),
		plans: z.array(SetSalesTargetMonthPlan).max(500)
	})
	.passthrough();
export const SetSalesTargetPlan = /*#__PURE__*/ z
	.object({
		membership_id: z.string().uuid(),
		value_paise: z.union([z.number(), z.null()]).optional(),
		lines: z.array(SetSalesTargetLine).max(200).optional(),
		expected_version: z.number().int().gte(0)
	})
	.passthrough();
export const SetSalesTargetsRequest = /*#__PURE__*/ z
	.object({ reason: z.string().max(500).optional(), plans: z.array(SetSalesTargetPlan).max(500) })
	.passthrough();
export const SalesTargetVersion = /*#__PURE__*/ z
	.object({
		version: z.number().int(),
		value_paise: z.union([z.number(), z.null()]),
		products: z.array(SalesTargetProduct),
		changed_by: z.string().uuid().optional(),
		changed_by_name: z.string().optional(),
		reason: z.string().optional(),
		changed_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const SalesTargetHistoryResponse = /*#__PURE__*/ z
	.object({
		membership_id: z.string().uuid(),
		period: z.string(),
		versions: z.array(SalesTargetVersion)
	})
	.passthrough();
export const WriteOffDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		order_id: z.string().uuid(),
		invoice_id: z.string().uuid(),
		number_display: z.string(),
		amount_paise: z.number().int(),
		reason: z.string(),
		approval_request_id: z.string().uuid().optional(),
		issued_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const ListWriteOffsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(WriteOffDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PostWriteOffRequest = /*#__PURE__*/ z
	.object({ amount_paise: z.number().int().gte(1), reason: z.string().min(10).max(1000) })
	.passthrough();
export const PostWriteOffResponse = /*#__PURE__*/ z
	.object({ id: z.string().uuid(), status: z.enum(['posted', 'pending_approval']) })
	.passthrough();

export { ErrorResponse };
