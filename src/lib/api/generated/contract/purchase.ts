/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `purchase` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './common';

export const PurchaseSupplierRequest = /*#__PURE__*/ z
	.object({
		name: z.string().max(200),
		kind: z.enum(['manufacturer', 'packing', 'other']),
		gstin: z.string().min(15).max(15),
		pan: z.string().min(10).max(10),
		state_code: z.string().min(2).max(2),
		address: z.string().max(500),
		phone: z.string().max(30),
		email: z.string().max(200),
		payment_terms_days: z.number().int().gte(0).lte(365),
		msme_udyam: z.string().max(30),
		msme_category: z.enum(['', 'micro', 'small', 'medium']),
		drug_licence: z.string().max(100),
		mfg_licence: z.string().max(100)
	})
	.partial()
	.passthrough();
export const PurchaseCreatedResponse = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number: z.string().optional(),
		warnings: z.array(z.enum(['past_sellable_cutoff', 'cash_over_limit'])).optional()
	})
	.passthrough();
export const PurchaseSupplierRow = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		name: z.string(),
		kind: z.string(),
		gstin: z.string().optional(),
		state_code: z.string(),
		phone: z.string().optional(),
		payment_terms_days: z.number().int().optional(),
		msme_category: z.string().optional(),
		is_active: z.boolean(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const PurchaseSupplierPage = /*#__PURE__*/ z
	.object({
		items: z.array(PurchaseSupplierRow),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PurchaseSupplierOptions = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					name: z.string(),
					kind: z.string(),
					state_code: z.string(),
					is_active: z.boolean()
				})
				.passthrough()
		)
	})
	.passthrough();
export const PurchaseSupplier = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		name: z.string(),
		kind: z.enum(['manufacturer', 'packing', 'other']),
		gstin: z.string().optional(),
		pan: z.string().optional(),
		state_code: z.string(),
		address: z.string().optional(),
		phone: z.string().optional(),
		email: z.string().optional(),
		payment_terms_days: z.number().int().optional(),
		msme_udyam: z.string().optional(),
		msme_category: z.enum(['', 'micro', 'small', 'medium']).optional(),
		drug_licence: z.string().optional(),
		mfg_licence: z.string().optional(),
		is_active: z.boolean(),
		outstanding_paise: z.number().int().optional(),
		on_account_paise: z.number().int().optional(),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const PurchaseLedgerPage = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					kind: z.enum(['bill', 'payment', 'debit_note']),
					document_id: z.string().uuid(),
					number: z.string(),
					date: z.string(),
					debit_paise: z.number().int(),
					credit_paise: z.number().int(),
					created_at: z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PurchaseMaterialRequest = /*#__PURE__*/ z
	.object({
		name: z.string().max(200),
		unit: z.string().max(20),
		hsn: z.string().max(8),
		gst_rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800), z.literal(4000)]),
		reorder_level: z.number().int().gte(0)
	})
	.partial()
	.passthrough();
export const PurchaseMaterialPage = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					name: z.string(),
					unit: z.string(),
					hsn: z.string().optional(),
					gst_rate_bps: z.number().int(),
					reorder_level: z.number().int(),
					quantity_on_hand: z.number().int(),
					is_active: z.boolean(),
					created_at: z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PurchaseMaterialOptions = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					name: z.string(),
					unit: z.string(),
					hsn: z.string().optional(),
					gst_rate_bps: z.number().int(),
					quantity_on_hand: z.number().int(),
					is_active: z.boolean()
				})
				.passthrough()
		)
	})
	.passthrough();
export const PurchaseMaterial = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		name: z.string(),
		unit: z.string(),
		hsn: z.string().optional(),
		gst_rate_bps: z.number().int(),
		reorder_level: z.number().int(),
		quantity_on_hand: z.number().int(),
		is_active: z.boolean(),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const PurchaseMaterialAdjustRequest = /*#__PURE__*/ z
	.object({ delta: z.number().int(), reason: z.string().max(200).optional() })
	.passthrough();
export const PurchaseMovementPage = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					kind: z.enum(['receipt', 'job_work_out', 'job_work_in', 'adjustment']),
					quantity: z.number().int(),
					on_hand_after: z.number().int(),
					reference: z.string(),
					occurred_at: z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PurchaseOrderLineRequest = /*#__PURE__*/ z
	.object({
		kind: z.enum(['product', 'material']),
		item_id: z.string().uuid(),
		ordered_qty: z.number().int().gte(1),
		free_qty: z.number().int().gte(0).optional(),
		rate_paise: z.number().int().gte(0)
	})
	.passthrough();
export const PurchaseOrderRequest = /*#__PURE__*/ z
	.object({
		supplier_id: z.string().uuid(),
		expected_on: z.string().optional(),
		notes: z.string().max(1000).optional(),
		lines: z.array(PurchaseOrderLineRequest).min(1).max(200)
	})
	.passthrough();
export const PurchaseOrderRow = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number: z.string(),
		supplier_id: z.string().uuid(),
		supplier_name: z.string(),
		state: z.string(),
		expected_on: z.string().optional(),
		total_paise: z.number().int(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const PurchaseOrderPage = /*#__PURE__*/ z
	.object({
		items: z.array(PurchaseOrderRow),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PurchaseOrderLine = /*#__PURE__*/ z
	.object({
		line_no: z.number().int(),
		kind: z.enum(['product', 'material']),
		item_id: z.string().uuid(),
		description: z.string(),
		hsn: z.string().optional(),
		gst_rate_bps: z.number().int(),
		ordered_qty: z.number().int(),
		free_qty: z.number().int(),
		rate_paise: z.number().int(),
		received_qty: z.number().int(),
		received_free_qty: z.number().int()
	})
	.passthrough();
export const PurchaseLinkedDoc = /*#__PURE__*/ z
	.object({
		kind: z.enum(['goods_receipt', 'bill']),
		id: z.string().uuid(),
		number: z.string(),
		label: z.string().optional()
	})
	.passthrough();
export const PurchaseOrder = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number: z.string(),
		supplier_id: z.string().uuid(),
		supplier_name: z.string(),
		state: z.enum(['draft', 'placed', 'part_received', 'received', 'short_closed', 'cancelled']),
		expected_on: z.string().optional(),
		notes: z.string().optional(),
		reason: z.string().optional(),
		lines: z.array(PurchaseOrderLine),
		total_paise: z.number().int(),
		receipts: z.array(PurchaseLinkedDoc),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const PurchaseReasonRequest = /*#__PURE__*/ z
	.object({ reason: z.string().max(500) })
	.passthrough();
export const PurchaseReceiptLineRequest = /*#__PURE__*/ z
	.object({
		kind: z.enum(['product', 'material']),
		item_id: z.string().uuid(),
		po_line_no: z.number().int().optional(),
		batch_number: z.string().max(100).optional(),
		mfg_date: z.string().optional(),
		expiry_date: z.string().optional(),
		mrp_paise: z.number().int().optional(),
		rate_paise: z.number().int().optional(),
		received_qty: z.number().int().optional(),
		free_qty: z.number().int().optional(),
		rejected_qty: z.number().int().optional()
	})
	.passthrough();
export const PurchaseGoodsReceiptRequest = /*#__PURE__*/ z
	.object({
		supplier_id: z.string().uuid(),
		purchase_order_id: z.string().uuid().optional(),
		supplier_ref: z.string().max(100),
		received_on: z.string(),
		notes: z.string().max(1000).optional(),
		lines: z.array(PurchaseReceiptLineRequest).min(1).max(200)
	})
	.passthrough();
export const PurchaseGoodsReceiptPage = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					number: z.string(),
					supplier_id: z.string().uuid(),
					supplier_name: z.string(),
					purchase_order_id: z.string().uuid().optional(),
					supplier_ref: z.string(),
					received_on: z.string(),
					billing: z.enum(['unbilled', 'part_billed', 'billed', 'nothing_to_bill']),
					created_at: z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PurchaseReceiptLine = /*#__PURE__*/ z
	.object({
		line_no: z.number().int(),
		kind: z.enum(['product', 'material']),
		item_id: z.string().uuid(),
		description: z.string(),
		po_line_no: z.number().int(),
		hsn: z.string().optional(),
		gst_rate_bps: z.number().int(),
		batch_number: z.string().optional(),
		mfg_date: z.string().optional(),
		expiry_date: z.string().optional(),
		mrp_paise: z.number().int(),
		rate_paise: z.number().int(),
		received_qty: z.number().int(),
		free_qty: z.number().int(),
		rejected_qty: z.number().int(),
		batch_id: z.string().uuid().optional(),
		billed_qty: z.number().int()
	})
	.passthrough();
export const PurchaseGoodsReceipt = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number: z.string(),
		supplier_id: z.string().uuid(),
		supplier_name: z.string(),
		purchase_order_id: z.string().uuid().optional(),
		supplier_ref: z.string(),
		received_on: z.string(),
		billing: z.enum(['unbilled', 'part_billed', 'billed', 'nothing_to_bill']),
		notes: z.string().optional(),
		lines: z.array(PurchaseReceiptLine),
		bills: z.array(PurchaseLinkedDoc),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const PurchaseBillLineRequest = /*#__PURE__*/ z
	.object({
		grn_id: z.string().uuid(),
		grn_line_no: z.number().int().gte(1),
		qty: z.number().int().gte(1),
		rate_paise: z.number().int().gte(0).optional()
	})
	.passthrough();
export const PurchaseBillRequest = /*#__PURE__*/ z
	.object({
		supplier_id: z.string().uuid(),
		invoice_no: z.string().max(100),
		bill_date: z.string(),
		itc_eligible: z.boolean().optional().default(true),
		invoice_total_paise: z.number().int().gte(0),
		lines: z.array(PurchaseBillLineRequest).min(1).max(200)
	})
	.passthrough();
export const PurchaseBillPage = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					number: z.string(),
					supplier_id: z.string().uuid(),
					supplier_name: z.string(),
					invoice_no: z.string(),
					bill_date: z.string(),
					due_on: z.string(),
					review: z.enum(['ok', 'needs_review']),
					total_paise: z.number().int(),
					outstanding_paise: z.number().int(),
					created_at: z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PurchaseBillLine = /*#__PURE__*/ z
	.object({
		grn_id: z.string().uuid(),
		grn_line_no: z.number().int(),
		kind: z.string(),
		item_id: z.string().uuid(),
		description: z.string(),
		hsn: z.string().optional(),
		gst_rate_bps: z.number().int(),
		qty: z.number().int(),
		rate_paise: z.number().int(),
		taxable_paise: z.number().int(),
		cgst_paise: z.number().int(),
		sgst_paise: z.number().int(),
		igst_paise: z.number().int()
	})
	.passthrough();
export const PurchaseBill = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number: z.string(),
		supplier_id: z.string().uuid(),
		supplier_name: z.string(),
		invoice_no: z.string(),
		fiscal_year: z.string(),
		bill_date: z.string(),
		due_on: z.string(),
		review: z.enum(['ok', 'needs_review']),
		itc_eligible: z.boolean(),
		supplier_state: z.string().optional(),
		company_state: z.string().optional(),
		lines: z.array(PurchaseBillLine),
		taxable_paise: z.number().int(),
		cgst_paise: z.number().int(),
		sgst_paise: z.number().int(),
		igst_paise: z.number().int(),
		round_off_paise: z.number().int().gte(-100).lte(100).optional(),
		total_paise: z.number().int(),
		paid_paise: z.number().int(),
		debited_paise: z.number().int(),
		outstanding_paise: z.number().int(),
		created_by_membership_id: z.string().uuid().optional(),
		variance_accepted_by_membership_id: z.string().uuid().optional(),
		variance_accepted_at: z.string().datetime({ offset: true }).optional(),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const PurchaseAllocation = /*#__PURE__*/ z
	.object({ bill_id: z.string().uuid(), amount_paise: z.number().int().gte(1) })
	.passthrough();
export const PurchasePaymentRequest = /*#__PURE__*/ z
	.object({
		supplier_id: z.string().uuid(),
		amount_paise: z.number().int().gte(1),
		method: z.enum(['neft', 'rtgs', 'upi', 'cheque', 'cash']),
		reference: z.string().max(100).optional(),
		paid_on: z.string(),
		allocations: z.array(PurchaseAllocation).max(100).optional()
	})
	.passthrough();
export const PurchasePaymentPage = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					number: z.string(),
					supplier_id: z.string().uuid(),
					supplier_name: z.string(),
					amount_paise: z.number().int(),
					method: z.string(),
					reference: z.string(),
					paid_on: z.string(),
					on_account_paise: z.number().int(),
					created_at: z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PurchasePayment = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number: z.string(),
		supplier_id: z.string().uuid(),
		supplier_name: z.string(),
		amount_paise: z.number().int(),
		method: z.string(),
		reference: z.string(),
		paid_on: z.string(),
		allocations: z.array(PurchaseAllocation),
		on_account_paise: z.number().int(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const postApiv1purchasepaymentsPaymentIdallocations_Body = /*#__PURE__*/ z
	.object({ allocations: z.array(PurchaseAllocation).min(1).max(100) })
	.passthrough();
export const PurchasePayableRow = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number: z.string(),
		supplier_id: z.string().uuid(),
		supplier_name: z.string(),
		invoice_no: z.string(),
		bill_date: z.string(),
		due_on: z.string(),
		review: z.enum(['ok', 'needs_review']),
		total_paise: z.number().int(),
		outstanding_paise: z.number().int(),
		days_past_due: z.number().int()
	})
	.passthrough();
export const PurchasePayablePage = /*#__PURE__*/ z
	.object({
		items: z.array(PurchasePayableRow),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PurchaseBucket = /*#__PURE__*/ z
	.object({ count: z.number().int(), amount_paise: z.number().int() })
	.passthrough();
export const PurchaseAgeing = /*#__PURE__*/ z
	.object({
		not_due: PurchaseBucket,
		days_1_15: PurchaseBucket,
		days_16_30: PurchaseBucket,
		days_31_60: PurchaseBucket,
		over_60: PurchaseBucket,
		due_soon: PurchaseBucket
	})
	.passthrough();
export const PurchaseDebitNoteLineRequest = /*#__PURE__*/ z
	.object({
		batch_id: z.string().uuid().optional(),
		product_id: z.string().uuid().optional(),
		bill_line_no: z.number().int().gte(1).optional(),
		description: z.string().max(200).optional(),
		qty: z.number().int().gte(1),
		rate_paise: z.number().int().gte(1).optional()
	})
	.passthrough();
export const PurchaseDebitNoteRequest = /*#__PURE__*/ z
	.object({
		supplier_id: z.string().uuid(),
		bill_id: z.string().uuid().optional(),
		reason: z.enum(['expired', 'damaged', 'short', 'rate_difference']),
		lines: z.array(PurchaseDebitNoteLineRequest).min(1).max(100)
	})
	.passthrough();
export const PurchaseDebitNotePage = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					number: z.string(),
					supplier_id: z.string().uuid(),
					supplier_name: z.string(),
					bill_id: z.string().uuid().optional(),
					reason: z.string(),
					supplier_credit_ref: z.string(),
					amount_paise: z.number().int(),
					created_at: z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PurchaseDebitNoteLine = /*#__PURE__*/ z
	.object({
		line_no: z.number().int(),
		product_id: z.string().uuid().optional(),
		batch_id: z.string().uuid().optional(),
		grn_id: z.string().uuid().optional(),
		grn_line_no: z.number().int().optional(),
		bill_line_no: z.number().int().optional(),
		description: z.string().max(200),
		hsn: z.string().optional(),
		gst_rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800), z.literal(4000)]),
		qty: z.number().int().gte(1),
		rate_paise: z.number().int().gte(1),
		cgst_paise: z.number().int(),
		sgst_paise: z.number().int(),
		igst_paise: z.number().int()
	})
	.passthrough();
export const PurchaseDebitNote = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number: z.string(),
		supplier_id: z.string().uuid(),
		supplier_name: z.string(),
		bill_id: z.string().uuid().optional(),
		reason: z.enum(['expired', 'damaged', 'short', 'rate_difference']),
		supplier_credit_ref: z.string(),
		lines: z.array(PurchaseDebitNoteLine),
		taxable_paise: z.number().int().optional(),
		cgst_paise: z.number().int().optional(),
		sgst_paise: z.number().int().optional(),
		igst_paise: z.number().int().optional(),
		amount_paise: z.number().int(),
		version: z.number().int().optional(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const PurchaseCreditNoteRequest = /*#__PURE__*/ z
	.object({ supplier_credit_ref: z.string().max(100) })
	.passthrough();
export const PurchaseChallanLineRequest = /*#__PURE__*/ z
	.object({
		material_id: z.string().uuid(),
		qty_sent: z.number().int().gte(1),
		value_paise: z.number().int().gte(0).optional()
	})
	.passthrough();
export const PurchaseChallanRequest = /*#__PURE__*/ z
	.object({
		job_worker_id: z.string().uuid(),
		challan_date: z.string(),
		purpose: z.string().max(500).optional(),
		lines: z.array(PurchaseChallanLineRequest).min(1).max(100)
	})
	.passthrough();
export const PurchaseChallanPage = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					number: z.string(),
					job_worker_id: z.string().uuid(),
					job_worker_name: z.string(),
					challan_date: z.string(),
					state: z.enum(['open', 'closed']),
					value_paise: z.number().int(),
					created_at: z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PurchaseBalances = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					job_worker_id: z.string().uuid(),
					job_worker_name: z.string(),
					material_id: z.string().uuid(),
					description: z.string(),
					uqc: z.string(),
					qty_sent: z.number().int(),
					qty_returned: z.number().int(),
					qty_consumed: z.number().int(),
					balance: z.number().int(),
					oldest_challan_date: z.string().optional()
				})
				.passthrough()
		)
	})
	.passthrough();
export const PurchaseItc04 = /*#__PURE__*/ z
	.object({
		from: z.string(),
		to: z.string(),
		sent: z.array(
			z
				.object({
					challan_no: z.string(),
					challan_date: z.string(),
					job_worker_gstin: z.string(),
					job_worker_state_code: z.string(),
					job_worker: z.string(),
					line_no: z.number().int(),
					description: z.string(),
					hsn: z.string().optional(),
					uqc: z.string(),
					qty: z.number().int(),
					value_paise: z.number().int(),
					gst_rate_bps: z.number().int().optional(),
					goods_type: z.enum(['inputs', 'capital_goods']).optional(),
					igst_rate_bps: z.number().int().optional(),
					cgst_rate_bps: z.number().int().optional(),
					sgst_rate_bps: z.number().int().optional(),
					cess_rate_bps: z.number().int().optional()
				})
				.passthrough()
		),
		received: z.array(
			z
				.object({
					challan_no: z.string(),
					challan_date: z.string(),
					job_worker_gstin: z.string(),
					job_worker_state_code: z.string(),
					job_worker: z.string(),
					receipt_no: z.number().int(),
					received_on: z.string(),
					receipt_ref: z.string(),
					job_worker_challan_date: z.string().optional(),
					nature_of_job_work: z.string().optional(),
					line_no: z.number().int(),
					description: z.string(),
					hsn: z.string().optional(),
					uqc: z.string(),
					qty_returned: z.number().int(),
					qty_consumed: z.number().int(),
					qty_lost: z.number().int().optional()
				})
				.passthrough()
		)
	})
	.passthrough();
export const PurchaseChallanLine = /*#__PURE__*/ z
	.object({
		line_no: z.number().int(),
		material_id: z.string().uuid(),
		description: z.string(),
		hsn: z.string().optional(),
		uqc: z.string(),
		gst_rate_bps: z.number().int().optional(),
		goods_type: z.enum(['inputs', 'capital_goods']).optional(),
		qty_sent: z.number().int(),
		value_paise: z.number().int(),
		qty_returned: z.number().int(),
		qty_consumed: z.number().int(),
		qty_lost: z.number().int().optional(),
		balance: z.number().int()
	})
	.passthrough();
export const PurchaseChallanReceiptLine = /*#__PURE__*/ z
	.object({
		line_no: z.number().int().gte(1),
		qty_returned: z.number().int().gte(0).optional(),
		qty_consumed: z.number().int().gte(0).optional(),
		qty_lost: z.number().int().gte(0).optional()
	})
	.passthrough();
export const PurchaseChallanReceipt = /*#__PURE__*/ z
	.object({
		receipt_no: z.number().int(),
		received_on: z.string(),
		challan_ref: z.string(),
		challan_date: z.string(),
		nature_of_job_work: z.string(),
		lines: z.array(PurchaseChallanReceiptLine),
		fg_description: z.string(),
		fg_qty: z.number().int(),
		grn_id: z.string().uuid().optional()
	})
	.passthrough();
export const PurchaseChallan = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number: z.string(),
		job_worker_id: z.string().uuid(),
		job_worker_name: z.string(),
		challan_date: z.string(),
		return_due_on: z.string(),
		purpose: z.string().optional(),
		state: z.enum(['open', 'closed']),
		lines: z.array(PurchaseChallanLine),
		receipts: z.array(PurchaseChallanReceipt),
		total_value_paise: z.number().int(),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const PurchaseChallanReceiptRequest = /*#__PURE__*/ z
	.object({
		received_on: z.string(),
		challan_ref: z.string().max(100).optional(),
		challan_date: z.string().optional(),
		nature_of_job_work: z.string().max(200).optional(),
		lines: z.array(PurchaseChallanReceiptLine).min(1),
		fg_description: z.string().max(200).optional(),
		fg_qty: z.number().int().gte(0).optional(),
		grn_id: z.string().uuid().optional()
	})
	.passthrough();
export const PurchaseSummary = /*#__PURE__*/ z
	.object({
		orders_awaiting: z.number().int(),
		orders_late: z.number().int(),
		orders_due_today: z.number().int(),
		receipts_to_bill: z.number().int(),
		bills_held: z.number().int(),
		materials_below_reorder: z.number().int(),
		ageing: PurchaseAgeing,
		awaiting: z.array(PurchaseOrderRow),
		due: z.array(PurchasePayableRow)
	})
	.partial()
	.passthrough();

export { ErrorResponse };
