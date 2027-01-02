/**
 * Gateway for Purchase (`/v1/purchase/...`). Components never call it: they go through `queries.ts`. Every answer is
 * parsed against Go's generated contract. HTTP shape only: no business logic, no state.
 *
 * A create answers `201 { id, number?, warnings? }`. Any other write answers the record as `GET` returns it (200), or
 * `204` (`null`) when the caller may write but not read it (ADR 0074). Lists are keyset pages, newest first.
 */
import type { z } from 'zod';
import { api } from '#lib/api/bff-client.ts';
import { requestExport, type ExportFormat } from '#lib/api/export-jobs.ts';
import { whileInProgress } from '#lib/api/in-progress.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { commandHeader } from '#lib/api/command-header.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	ageingSchema,
	balancesSchema,
	billPageSchema,
	billSchema,
	challanPageSchema,
	challanSchema,
	createdSchema,
	debitNotePageSchema,
	debitNoteSchema,
	itc04Schema,
	ledgerPageSchema,
	materialOptionsSchema,
	materialPageSchema,
	materialSchema,
	movementPageSchema,
	openingPayableSchema,
	orderPageSchema,
	orderSchema,
	payablePageSchema,
	paymentPageSchema,
	paymentSchema,
	receiptPageSchema,
	receiptSchema,
	reorderSchema,
	supplierOptionsSchema,
	supplierPageSchema,
	supplierSchema,
	type AdjustBody,
	type Ageing,
	type Itc04Table,
	type BillBody,
	billPreviewSchema,
	type BillPreview,
	type BillPreviewBody,
	type BillRow,
	type Challan,
	type ChallanBody,
	type ChallanReceiptBody,
	type ChallanRow,
	type Created,
	type CreditNoteBody,
	type DebitNote,
	type DebitNoteBody,
	type DebitNoteRow,
	type GoodsReceipt,
	type Itc04,
	type JobWorkBalances,
	type LedgerEntry,
	type Material,
	type MaterialBody,
	type FillOpeningBillNumberBody,
	type OpeningPayable,
	type MaterialMovement,
	type MaterialOptions,
	type MaterialRow,
	type OrderBody,
	type OrderEditBody,
	type OrderRow,
	type PayableRow,
	type PaymentBody,
	type PaymentRow,
	type PaymentsMeta,
	type PaymentsParams,
	type PurchaseBillDto,
	type PurchaseOrderDto,
	type ReceiptBody,
	type ReceiptRow,
	type Supplier,
	type SupplierBody,
	type SupplierOptions,
	type SupplierPayment,
	type SupplierRow
} from './schemas';

type Params = CursorParams & Record<string, string | number | boolean | undefined>;
type PageSchema = z.ZodType<{ items: unknown[]; has_more: boolean; next_cursor?: string }>;

/** One keyset page of any Purchase list: the path, its filters and the cursor. */
async function listPage<S extends PageSchema>(
	path: string,
	schema: S,
	params: Params,
	signal?: AbortSignal
): Promise<Page<z.output<S>['items'][number]>> {
	const { cursor, page_size, ...filters } = params;
	return toPage(
		await api.get(path, schema, {
			query: { ...filters, ...cursorQuery({ cursor, page_size }) },
			signal
		}),
		'items'
	) as Page<z.output<S>['items'][number]>;
}

// ── Suppliers ───────────────────────────────────────────────────────

export const listSuppliers = (p: Params = {}, s?: AbortSignal): Promise<Page<SupplierRow>> =>
	listPage('/v1/purchase/suppliers', supplierPageSchema, p, s);
export const getSupplier = (id: string, signal?: AbortSignal): Promise<Supplier> =>
	api.get(`/v1/purchase/suppliers/${seg(id)}`, supplierSchema, { signal });
export const supplierOptions = (signal?: AbortSignal, q?: string): Promise<SupplierOptions> =>
	api.get('/v1/purchase/suppliers/options', supplierOptionsSchema, { query: { q }, signal });
export const createSupplier = (body: SupplierBody): Promise<Created | null> =>
	api.postResource('/v1/purchase/suppliers', body, createdSchema);
export const updateSupplier = (id: string, body: SupplierBody): Promise<Supplier | null> =>
	api.patchResource(`/v1/purchase/suppliers/${seg(id)}`, body, supplierSchema);
export const deactivateSupplier = (id: string): Promise<Supplier | null> =>
	api.postResource(`/v1/purchase/suppliers/${seg(id)}/deactivate`, {}, supplierSchema);
export const reactivateSupplier = (id: string): Promise<Supplier | null> =>
	api.postResource(`/v1/purchase/suppliers/${seg(id)}/reactivate`, {}, supplierSchema);
export const listSupplierLedger = (
	id: string,
	p: Params = {},
	s?: AbortSignal
): Promise<Page<LedgerEntry>> =>
	listPage(`/v1/purchase/suppliers/${seg(id)}/ledger-entries`, ledgerPageSchema, p, s);

// ── Packing material ────────────────────────────────────────────────

export const listMaterials = (p: Params = {}, s?: AbortSignal): Promise<Page<MaterialRow>> =>
	listPage('/v1/purchase/materials', materialPageSchema, p, s);
export const getMaterial = (id: string, signal?: AbortSignal): Promise<Material> =>
	api.get(`/v1/purchase/materials/${seg(id)}`, materialSchema, { signal });
export const materialOptions = (signal?: AbortSignal, q?: string): Promise<MaterialOptions> =>
	api.get('/v1/purchase/materials/options', materialOptionsSchema, { query: { q }, signal });
export const createMaterial = (body: MaterialBody): Promise<Created | null> =>
	api.postResource('/v1/purchase/materials', body, createdSchema);
export const updateMaterial = (id: string, body: MaterialBody): Promise<Material | null> =>
	api.patchResource(`/v1/purchase/materials/${seg(id)}`, body, materialSchema);
export const deactivateMaterial = (id: string): Promise<Material | null> =>
	api.postResource(`/v1/purchase/materials/${seg(id)}/deactivate`, {}, materialSchema);
export const reactivateMaterial = (id: string): Promise<Material | null> =>
	api.postResource(`/v1/purchase/materials/${seg(id)}/reactivate`, {}, materialSchema);
export const adjustMaterial = (
	id: string,
	body: AdjustBody,
	commandId: string
): Promise<Material | null> =>
	api.postResource(`/v1/purchase/materials/${seg(id)}/adjustments`, body, materialSchema, {
		headers: commandHeader(commandId)
	});
export const listMaterialMovements = (
	id: string,
	p: Params = {},
	s?: AbortSignal
): Promise<Page<MaterialMovement>> =>
	listPage(`/v1/purchase/materials/${seg(id)}/movements`, movementPageSchema, p, s);

// ── Purchase orders ─────────────────────────────────────────────────

export const listOrders = (p: Params = {}, s?: AbortSignal): Promise<Page<OrderRow>> =>
	listPage('/v1/purchase/orders', orderPageSchema, p, s);
export const getOrder = (id: string, signal?: AbortSignal): Promise<PurchaseOrderDto> =>
	api.get(`/v1/purchase/orders/${seg(id)}`, orderSchema, { signal });
export const createOrder = (body: OrderBody): Promise<Created | null> =>
	api.postResource('/v1/purchase/orders', body, createdSchema);
/** A create under a command id: sent again with the same body, Go answers the first order instead of a second. */
export const createOrderOnce = (body: OrderBody, commandId: string): Promise<Created | null> =>
	whileInProgress(() =>
		api.postResource('/v1/purchase/orders', body, createdSchema, {
			headers: commandHeader(commandId)
		})
	);
export const editOrder = (id: string, body: OrderEditBody): Promise<PurchaseOrderDto | null> =>
	api.patchResource(`/v1/purchase/orders/${seg(id)}`, body, orderSchema);
/** `draft` -> `placed`. There is no approval step: placing needs only `purchase.orders.manage`. */
export const placeOrder = (id: string): Promise<PurchaseOrderDto | null> =>
	api.postResource(`/v1/purchase/orders/${seg(id)}/placements`, {}, orderSchema);
export const cancelOrder = (id: string, reason: string): Promise<PurchaseOrderDto | null> =>
	api.postResource(`/v1/purchase/orders/${seg(id)}/cancel`, { reason }, orderSchema);
export const shortCloseOrder = (id: string, reason: string): Promise<PurchaseOrderDto | null> =>
	api.postResource(`/v1/purchase/orders/${seg(id)}/short-closures`, { reason }, orderSchema);

// ── Goods in ────────────────────────────────────────────────────────

export const listReceipts = (p: Params = {}, s?: AbortSignal): Promise<Page<ReceiptRow>> =>
	listPage('/v1/purchase/goods-receipts', receiptPageSchema, p, s);
export const getReceipt = (id: string, signal?: AbortSignal): Promise<GoodsReceipt> =>
	api.get(`/v1/purchase/goods-receipts/${seg(id)}`, receiptSchema, { signal });
/**
 * Saves the receipt Pending and asks Inventory to take the stock in (X4E-5): the answer's `status` says whether it is
 * `pending` or already `received` (nothing for Inventory to take). Nothing is saved when Inventory refuses a line at once.
 */
export const postReceipt = (body: ReceiptBody, commandId: string): Promise<Created | null> =>
	api.postResource('/v1/purchase/goods-receipts', body, createdSchema, {
		headers: commandHeader(commandId)
	});
/** Sends a stalled receipt to Inventory again, as it was and under the same id (409 `not_pending` once answered). */
export const retryReceipt = (id: string, commandId: string): Promise<GoodsReceipt | null> =>
	api.postResource(`/v1/purchase/goods-receipts/${seg(id)}/retry`, {}, receiptSchema, {
		headers: commandHeader(commandId)
	});

/** Gives up on a stalled receipt, or a stalled cancel of one, that Inventory never answered. */
export const abandonReceipt = (id: string, commandId: string): Promise<GoodsReceipt | null> =>
	api.postResource(`/v1/purchase/goods-receipts/${seg(id)}/abandonments`, {}, receiptSchema, {
		headers: commandHeader(commandId)
	});

/**
 * Cancels a received, unbilled receipt: it reads `cancelling` while the packing material and the stock are taken back
 * out, then `cancelled`. 409 `receipt_billed`, `material_used`, `cancel_in_progress`, `already_cancelled`.
 */
export const cancelReceipt = (
	id: string,
	reason: string,
	commandId: string
): Promise<GoodsReceipt | null> =>
	api.postResource(
		`/v1/purchase/goods-receipts/${seg(id)}/cancellations`,
		{ reason },
		receiptSchema,
		{ headers: commandHeader(commandId) }
	);
/** Sends a stalled cancellation's step again (409 `not_cancelling` once answered). */
export const retryReceiptCancel = (id: string, commandId: string): Promise<GoodsReceipt | null> =>
	api.postResource(
		`/v1/purchase/goods-receipts/${seg(id)}/cancellations/retry`,
		{},
		receiptSchema,
		{ headers: commandHeader(commandId) }
	);

// ── Bills ───────────────────────────────────────────────────────────

export const listBills = (p: Params = {}, s?: AbortSignal): Promise<Page<BillRow>> =>
	listPage('/v1/purchase/bills', billPageSchema, p, s);
export const getBill = (id: string, signal?: AbortSignal): Promise<PurchaseBillDto> =>
	api.get(`/v1/purchase/bills/${seg(id)}`, billSchema, { signal });
/** Works a bill out and keeps nothing: a read, though it is a POST. */
export const previewBill = (body: BillPreviewBody, signal?: AbortSignal): Promise<BillPreview> =>
	api.postJson('/v1/purchase/bill-previews', body, billPreviewSchema, { signal });
export const postBill = (body: BillBody, commandId: string): Promise<Created | null> =>
	api.postResource('/v1/purchase/bills', body, createdSchema, {
		headers: commandHeader(commandId)
	});
/**
 * Cancel a bill nothing has settled (BFF 5bl): 409 `bill_has_settlements` once anything was paid, set against or
 * returned on it, 409 `already_cancelled`. The bill is kept. 200 the bill, 204 `null`.
 */
export const cancelBill = (
	id: string,
	reason: string,
	commandId: string
): Promise<PurchaseBillDto | null> =>
	whileInProgress(() =>
		api.postResource(`/v1/purchase/bills/${seg(id)}/cancellations`, { reason }, billSchema, {
			headers: commandHeader(commandId)
		})
	);
/**
 * Enter a held bill again: same supplier, receipt lines and quantities. `version` is the bill as the editor read it;
 * 409 `version_conflict` once it changed. 200 the bill, 204 `null`.
 */
export const reviseBill = (
	id: string,
	body: BillBody & { version: number },
	commandId: string
): Promise<PurchaseBillDto | null> =>
	api.putResource(`/v1/purchase/bills/${seg(id)}`, body, billSchema, {
		headers: commandHeader(commandId)
	});
/** `version` is the bill the checker read: a difference they did not see is not accepted. */
export const acceptVariance = (
	id: string,
	version: number,
	commandId: string
): Promise<PurchaseBillDto | null> =>
	api.postResource(`/v1/purchase/bills/${seg(id)}/variance-acceptances`, { version }, billSchema, {
		headers: commandHeader(commandId)
	});

// ── Payments and payables ───────────────────────────────────────────

/** The payments in the sort asked (`purchase.supplier_payments`); the first page says the sort Go applied. */
export async function listPayments(
	params: PaymentsParams & CursorParams = {},
	signal?: AbortSignal
): Promise<Page<PaymentRow, PaymentsMeta>> {
	const { cursor, page_size, ...filters } = params;
	const body = await api.get('/v1/purchase/payments', paymentPageSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal
	});
	return { ...toPage<'items', PaymentRow, PaymentsMeta>(body, 'items'), meta: { sort: body.sort } };
}
export const getPayment = (id: string, signal?: AbortSignal): Promise<SupplierPayment> =>
	api.get(`/v1/purchase/payments/${seg(id)}`, paymentSchema, { signal });
/** A supplier payment; `commandId` makes a resend of the same submit record it once (`api/command-submit.ts`). */
export const recordPayment = (body: PaymentBody, commandId: string): Promise<Created | null> =>
	whileInProgress(() =>
		api.postResource('/v1/purchase/payments', body, createdSchema, {
			headers: commandHeader(commandId)
		})
	);
/** Cancels a wrong supplier payment (kept, with its number): the bills it paid owe again. Answers the payment, or 204. */
export const cancelPayment = (
	id: string,
	reason: string,
	commandId: string
): Promise<SupplierPayment | null> =>
	whileInProgress(() =>
		api.postResource(`/v1/purchase/payments/${seg(id)}/cancellations`, { reason }, paymentSchema, {
			headers: commandHeader(commandId)
		})
	);
export const listPayables = (p: Params = {}, s?: AbortSignal): Promise<Page<PayableRow>> =>
	listPage('/v1/purchase/payables', payablePageSchema, p, s);
/** The list's filters, as a file (W1 exports). */
export const exportPayables = (
	filters: Parameters<typeof requestExport>[1],
	format: ExportFormat
) => requestExport('/v1/purchase/payables/export', { ...filters, format });
export const payablesAgeing = (signal?: AbortSignal): Promise<Ageing> =>
	api.get('/v1/purchase/payables/ageing-buckets', ageingSchema, { signal });
/** A payables row of the old books (`kind: opening_bill`) is its own resource, never a bill. */
export const getOpeningPayable = (id: string, signal?: AbortSignal): Promise<OpeningPayable> =>
	api.get(`/v1/purchase/opening-payables/${seg(id)}`, openingPayableSchema, { signal });
export const cancelOpeningPayable = (id: string, reason: string, commandId: string) =>
	api.postResource(
		`/v1/purchase/opening-payables/${seg(id)}/cancellations`,
		{ reason },
		openingPayableSchema,
		{ headers: commandHeader(commandId) }
	);

/** Adds the number of an opening bill an import landed without one (fill-only); answers the opening, or 204. */
export const fillOpeningPayableBillNumber = (
	id: string,
	body: FillOpeningBillNumberBody
): Promise<OpeningPayable | null> =>
	api.patchResource(`/v1/purchase/opening-payables/${seg(id)}`, body, openingPayableSchema);

// ── Returns to supplier ─────────────────────────────────────────────

export const listDebitNotes = (p: Params = {}, s?: AbortSignal): Promise<Page<DebitNoteRow>> =>
	listPage('/v1/purchase/debit-notes', debitNotePageSchema, p, s);
export const getDebitNote = (id: string, signal?: AbortSignal): Promise<DebitNote> =>
	api.get(`/v1/purchase/debit-notes/${seg(id)}`, debitNoteSchema, { signal });
/**
 * Saves the return Pending, lowers the supplier's payable at once and asks Inventory to send the goods back (X4E-5); a
 * short or rate-difference note is `issued` at once.
 */
export const issueDebitNote = (body: DebitNoteBody, commandId: string): Promise<Created | null> =>
	api.postResource('/v1/purchase/debit-notes', body, createdSchema, {
		headers: commandHeader(commandId)
	});
/** Sends a stalled return to Inventory again, as it was and under the same id (409 `not_pending` once answered). */
export const retryDebitNote = (id: string, commandId: string): Promise<DebitNote | null> =>
	api.postResource(`/v1/purchase/debit-notes/${seg(id)}/retry`, {}, debitNoteSchema, {
		headers: commandHeader(commandId)
	});
/** Gives up on a stalled return that Inventory never answered (409 `not_pending` once it has). */
export const abandonDebitNote = (id: string, commandId: string): Promise<DebitNote | null> =>
	api.postResource(`/v1/purchase/debit-notes/${seg(id)}/abandonments`, {}, debitNoteSchema, {
		headers: commandHeader(commandId)
	});
/** Cancels an issued return: 409 `debit_note_credit_applied` while its credit is set against a bill. */
export const cancelDebitNote = (
	id: string,
	reason: string,
	commandId: string
): Promise<DebitNote | null> =>
	api.postResource(
		`/v1/purchase/debit-notes/${seg(id)}/cancellations`,
		{ reason },
		debitNoteSchema,
		{
			headers: commandHeader(commandId)
		}
	);
export const recordCreditNote = (
	id: string,
	body: CreditNoteBody,
	commandId: string
): Promise<DebitNote | null> =>
	api.postResource(`/v1/purchase/debit-notes/${seg(id)}/credit-notes`, body, debitNoteSchema, {
		headers: commandHeader(commandId)
	});

// ── Job work ────────────────────────────────────────────────────────

export const listChallans = (p: Params = {}, s?: AbortSignal): Promise<Page<ChallanRow>> =>
	listPage('/v1/purchase/job-work-challans', challanPageSchema, p, s);
export const getChallan = (id: string, signal?: AbortSignal): Promise<Challan> =>
	api.get(`/v1/purchase/job-work-challans/${seg(id)}`, challanSchema, { signal });
export const sendChallan = (body: ChallanBody, commandId: string): Promise<Created | null> =>
	api.postResource('/v1/purchase/job-work-challans', body, createdSchema, {
		headers: commandHeader(commandId)
	});
export const receiveChallan = (
	id: string,
	body: ChallanReceiptBody,
	commandId: string
): Promise<Challan | null> =>
	api.postResource(`/v1/purchase/job-work-challans/${seg(id)}/receipts`, body, challanSchema, {
		headers: commandHeader(commandId)
	});
/** Cancels a challan nothing has come back on (409 `job_work_has_receipts`): the material returns to store. */
export const cancelChallan = (
	id: string,
	reason: string,
	commandId: string
): Promise<Challan | null> =>
	api.postResource(
		`/v1/purchase/job-work-challans/${seg(id)}/cancellations`,
		{ reason },
		challanSchema,
		{
			headers: commandHeader(commandId)
		}
	);
export const cancelChallanReceipt = (
	id: string,
	receiptNo: number,
	reason: string,
	commandId: string
): Promise<Challan | null> =>
	api.postResource(
		`/v1/purchase/job-work-challans/${seg(id)}/receipts/${seg(String(receiptNo))}/cancellations`,
		{ reason },
		challanSchema,
		{ headers: commandHeader(commandId) }
	);
export const jobWorkBalances = (signal?: AbortSignal): Promise<JobWorkBalances> =>
	api.get('/v1/purchase/job-work-balances', balancesSchema, { signal });
export const itc04 = (from: string, to: string, signal?: AbortSignal): Promise<Itc04> =>
	api.get('/v1/purchase/job-work-returns', itc04Schema, { query: { from, to }, signal });
/** Asks Go to make one table of the return as a CSV file (one table per file, so the table is always named). */
export const askItc04Export = (from: string, to: string, table: Itc04Table) =>
	requestExport('/v1/purchase/job-work-returns/export', { from, to, table });

// ── Buying again ────────────────────────────────────────────────────

/** What is under its reorder level and not on order, with its last supplier (lowest stock first, 100 of each kind). */
export const reorderSuggestions = (signal?: AbortSignal) =>
	api.get('/v1/purchase/reorder-suggestions', reorderSchema, { signal });

// ── Lists as files (ADR 0094): the list's own filters and the format; Go ignores the sort. ──

export const exportSuppliers = (filters: object, format: ExportFormat) =>
	requestExport('/v1/purchase/suppliers/export', { ...filters, format });

export const exportPurchaseOrders = (filters: object, format: ExportFormat) =>
	requestExport('/v1/purchase/orders/export', { ...filters, format });

export const exportGoodsReceipts = (filters: object, format: ExportFormat) =>
	requestExport('/v1/purchase/goods-receipts/export', { ...filters, format });

export const exportBills = (filters: object, format: ExportFormat) =>
	requestExport('/v1/purchase/bills/export', { ...filters, format });

export const exportDebitNotes = (filters: object, format: ExportFormat) =>
	requestExport('/v1/purchase/debit-notes/export', { ...filters, format });

export const exportSupplierPayments = (filters: object, format: ExportFormat) =>
	requestExport('/v1/purchase/payments/export', { ...filters, format });

export const exportMaterials = (filters: object, format: ExportFormat) =>
	requestExport('/v1/purchase/materials/export', { ...filters, format });

export const exportJobWorkChallans = (filters: object, format: ExportFormat) =>
	requestExport('/v1/purchase/job-work-challans/export', { ...filters, format });
