/**
 * TanStack Query hooks for the orders and quotations screens.
 *
 * Each write answers the record (200) or nothing (204, ADR 0074): `createResourceMutation` writes the answer into the
 * record's own cache entry (`writes`), re-reads it on a 204, and invalidates the lists that show it. A write that
 * answers something other than the record (a payment, an invoice, an approval) invalidates every read it changes.
 */
import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import { restockAwaited } from '#lib/utils/restock-wait.ts';
import { createSettlingQuery, settlingDetailOptions, settlingRefetch } from '#lib/api/settling.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots, sharedKeys } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import { ConflictError, isApiError, ValidationError } from '#lib/api/api-errors.ts';
import * as api from './api';
import { orderMoving, orderStatus } from './order-money';
import type {
	CreditNote,
	CustomerAccountRow,
	ListCustomerAccountsParams,
	ListOrdersParams,
	ListQuotationsParams,
	CancelOrderBody,
	MintCreditNoteBody,
	OrderDto,
	QuotationDto,
	SetCustomerAccountBody
} from './schemas';

/** Orders and quotations share a root so a quote approved into an order refreshes both lists. */
const root = queryRoots.orders;

const ordersKeys = {
	all: root,
	orderLists: sharedKeys.orderLists,
	orderList: (p: ListOrdersParams) => [...ordersKeys.orderLists(), p] as const,
	order: sharedKeys.order,
	payments: (id: string) => [...root, 'payments', id] as const,
	invoice: (id: string) => [...root, 'invoice', id] as const,
	creditNotes: (id: string) => [...root, 'credit-notes', id] as const,
	writeOffs: (id: string) => [...root, 'write-offs', id] as const,
	picking: (id: string) => [...root, 'picking', id] as const,
	quotationLists: () => [...root, 'quotation-list'] as const,
	quotationList: (p: ListQuotationsParams) => [...ordersKeys.quotationLists(), p] as const,
	quotation: (id: string) => [...root, 'quotation', id] as const,
	pricingRules: () => [...root, 'pricing-rules'] as const,
	applicableSchemes: (customer: string, products: readonly string[]) =>
		[...root, 'applicable-schemes', customer, ...products] as const,
	customerAccount: (leadId: string) => [...root, 'customer-account', leadId] as const,
	// the Payments > Customers list: under the orders root, so every money move re-reads it
	customerAccountLists: () => [...root, 'customer-account-list'] as const,
	customerAccountList: (p: ListCustomerAccountsParams) =>
		[...ordersKeys.customerAccountLists(), p] as const,
	customerAccounts: () => [...root, 'customer-account'] as const
};

// ── Reads ───────────────────────────────────────────────────────────

/** `enabled` holds the request back while the other list of the app is the open one. */
export function ordersList(
	getParams: () => ListOrdersParams,
	enabled: () => boolean = () => true
): InfiniteList<OrderDto, { sort?: string }> {
	return createInfiniteList<OrderDto, { sort?: string }>({
		read: () => ({
			queryKey: ordersKeys.orderList(getParams()),
			queryFn: ({ cursor, signal }) => api.listOrders({ ...getParams(), cursor }, signal)
		}),
		enabled
	});
}

export function quotationsList(
	getParams: () => ListQuotationsParams,
	enabled: () => boolean = () => true
): InfiniteList<QuotationDto, { sort?: string }> {
	return createInfiniteList<QuotationDto, { sort?: string }>({
		read: () => ({
			queryKey: ordersKeys.quotationList(getParams()),
			queryFn: ({ cursor, signal }) => api.listQuotations({ ...getParams(), cursor }, signal)
		}),
		enabled
	});
}

/** The customers who owe or have an account set, longest overdue first; `enabled` holds it back while another view is open. */
export function customerAccountsList(
	getParams: () => ListCustomerAccountsParams = () => ({}),
	enabled: () => boolean = () => true
): InfiniteList<CustomerAccountRow, { sort?: string }> {
	return createInfiniteList<CustomerAccountRow, { sort?: string }>({
		read: () => ({
			queryKey: ordersKeys.customerAccountList(getParams()),
			queryFn: ({ cursor, signal }) => api.listCustomerAccounts({ ...getParams(), cursor }, signal)
		}),
		enabled
	});
}

/** A customer's credit account; `enabled` holds it back from a caller who may not read payments (Go: 403). */
export function customerAccountQuery(getLeadId: () => string, enabled: () => boolean = () => true) {
	return createQuery(() => ({
		queryKey: ordersKeys.customerAccount(getLeadId()),
		queryFn: ({ signal }) => api.getCustomerAccount(getLeadId(), signal),
		enabled: enabled() && Boolean(getLeadId())
	}));
}

/**
 * A customer's account change answers the account (or 204: re-read). The confirm gate reads it, so nothing else is
 * cached from it; the tray shows the new position at once.
 */
export const setCustomerAccountMutation = () =>
	createResourceMutation({
		fn: (v: { leadId: string; req: SetCustomerAccountBody }) =>
			api.setCustomerAccount(v.leadId, v.req),
		writes: (v, account) => [[ordersKeys.customerAccount(v.leadId), account]],
		// the customers list shows each account's terms, limit and hold
		invalidate: () => [ordersKeys.customerAccountLists()],
		successToast: 'Credit account saved',
		inlineErrors: true
	});

/**
 * One order, read again while it waits for an event (its token, its stock, its money's settlement, its invoice's
 * balance: `orderMoving`), and when the wait ends the lists and the money it moved are read again.
 * `readsInvoices` is whether the caller would see the invoice's balance (the wait for it is theirs to watch).
 */
export function orderQuery(getId: () => string, readsInvoices: () => boolean = () => false) {
	return createSettlingQuery<OrderDto>({
		getId,
		queryKey: ordersKeys.order,
		read: (id, signal) => api.getOrder(id, signal),
		statusOf: orderStatus,
		isMoving: (o) => o !== undefined && orderMoving(o, readsInvoices()),
		onSettle: (qc, o) => {
			for (const queryKey of [
				ordersKeys.orderLists(),
				ordersKeys.payments(o.id),
				ordersKeys.invoice(o.id),
				ordersKeys.creditNotes(o.id),
				ordersKeys.writeOffs(o.id),
				queryRoots.payments,
				queryRoots.home
			])
				void qc.invalidateQueries({ queryKey });
		}
	});
}

export function quotationQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: ordersKeys.quotation(getId()),
		queryFn: ({ signal }) => api.getQuotation(getId(), signal),
		enabled: Boolean(getId())
	}));
}

/** What was received on an order; `enabled` holds it back from a caller who may not read payments (Go: 403). */
export function paymentsQuery(getId: () => string, enabled: () => boolean) {
	return createQuery(() => ({
		queryKey: ordersKeys.payments(getId()),
		queryFn: ({ signal }) => api.listPayments(getId(), signal),
		enabled: enabled() && Boolean(getId())
	}));
}

/** The invoice, or `null` while there is none (Go answers 404 `invoice_not_found` for an in-scope order without one). */
export function invoiceQuery(getId: () => string, enabled: () => boolean) {
	return createQuery(() => ({
		queryKey: ordersKeys.invoice(getId()),
		queryFn: async ({ signal }) => {
			try {
				return await api.getInvoice(getId(), signal);
			} catch (err) {
				if (isApiError(err) && err.code === 'invoice_not_found') return null;
				throw err;
			}
		},
		enabled: enabled() && Boolean(getId())
	}));
}

/** What the packer takes off the shelf; read again whenever the order's writes invalidate its root. */
export function pickingListQuery(getId: () => string, enabled: () => boolean) {
	return createQuery(() => ({
		queryKey: ordersKeys.picking(getId()),
		queryFn: ({ signal }) => api.listPickingLines(getId(), signal),
		enabled: enabled() && Boolean(getId())
	}));
}

/** The credit notes of an order, read again while returned goods are still on their way back into stock. */
export function creditNotesQuery(getId: () => string, enabled: () => boolean) {
	const qc = useQueryClient();
	const refetchInterval = settlingRefetch<CreditNote[]>(
		(notes) => notes?.some(restockAwaited) ?? false
	);
	return createQuery(() => ({
		...settlingDetailOptions<CreditNote[]>({
			qc,
			queryKey: ordersKeys.creditNotes(getId()),
			read: (signal) => api.listCreditNotes(getId(), signal),
			statusOf: () => undefined,
			onSettle: () => {}
		}),
		refetchInterval,
		enabled: enabled() && Boolean(getId()),
		retry: false
	}));
}

/** The goods of a credit note, asked of Inventory again; the note is on its order and on an opening bill. */
export const retryRestockMutation = () =>
	createResourceMutation({
		fn: ({ id, commandId }: OrderStepSubmit) => api.retryRestock(id, commandId),
		invalidate: () => [queryRoots.orders, queryRoots.payments],
		successToast: 'Sent again',
		inlineErrors: true
	});

/** The write-offs of an order (beside its credit notes). */
export function writeOffsQuery(getId: () => string, enabled: () => boolean) {
	return createQuery(() => ({
		queryKey: ordersKeys.writeOffs(getId()),
		queryFn: ({ signal }) => api.listWriteOffs(getId(), signal),
		enabled: enabled() && Boolean(getId()),
		retry: false
	}));
}

/**
 * The caller's own pricing rules, read while the quote editor is open (APR-I8): the limit shows on a new quote too, and
 * the Rate field only where a typed rate is taken.
 */
export function pricingRulesQuery(enabled: () => boolean) {
	return createQuery(() => ({
		queryKey: ordersKeys.pricingRules(),
		queryFn: ({ signal }) => api.getPricingRules(signal),
		enabled: enabled(),
		staleTime: 60_000
	}));
}

/** Asks nothing until the quote has a customer and a line. */
export function applicableSchemesQuery(customer: () => string, products: () => readonly string[]) {
	return createQuery(() => {
		const ids = [...products()].sort();
		return {
			queryKey: ordersKeys.applicableSchemes(customer(), ids),
			queryFn: ({ signal }) => api.listApplicableSchemes(customer(), ids, signal),
			enabled: customer() !== '' && ids.length > 0,
			staleTime: 60_000
		};
	});
}

// ── Writes ──────────────────────────────────────────────────────────

/** An order write: the order is written into its entry (re-read on a 204) and the lists refresh. */
function orderWrite<V extends { id: string }>(
	fn: (vars: V) => Promise<OrderDto | null>,
	successToast: string | ((v: V, order: OrderDto | null) => string),
	extra: (id: string) => ReadonlyArray<readonly unknown[]> = () => [],
	/** a form or dialog shows the failure itself; a bare button leaves it to the global toast */
	inlineErrors = true,
	/** a refusal that means the screen is behind (the order is read again) */
	behind: (error: Error) => boolean = () => false
) {
	return createResourceMutation({
		fn,
		writes: (v: V, order) => [[ordersKeys.order(v.id), order]],
		invalidate: (v) => [ordersKeys.orderLists(), ...extra(v.id)],
		invalidateOnError: (v, error) => (behind(error) ? [ordersKeys.order(v.id)] : []),
		successToast,
		inlineErrors
	});
}

const CONFIRM_BEHIND: ReadonlySet<string> = new Set([
	'order_stock_release_pending',
	'order_token_withdrawn',
	'advance_not_met'
]);

export const confirmOrderMutation = () =>
	orderWrite(
		(v: { id: string; override_reason?: string; commandId: string }) =>
			api.confirmOrder(
				v.id,
				v.override_reason ? { credit_override_reason: v.override_reason } : {},
				v.commandId
			),
		'Order confirmed',
		// a confirm moves what the customer owes
		() => [ordersKeys.customerAccounts()],
		// the credit hold is shown on the order itself (CreditHoldTray); any other failure is an inline alert there (`confirm-failure`)
		true,
		// its stock is still being released, its advance is short or was taken back: the order is behind the screen
		(error) => isApiError(error) && CONFIRM_BEHIND.has(error.code ?? '')
	);

/** The stock is not held after all: the order is read again, and its stock tray says why. */
const stockNotHeld = (error: Error) => isApiError(error) && error.code === 'order_stock_not_held';

export const packOrderMutation = () =>
	orderWrite(
		(v: { id: string; req: Parameters<typeof api.packOrder>[1]; commandId: string }) =>
			api.packOrder(v.id, v.req, v.commandId),
		'Order packed',
		undefined,
		true,
		stockNotHeld
	);

export const retryStockReservationMutation = () =>
	orderWrite(
		({ id, commandId }: OrderStepSubmit) => api.retryStockReservation(id, commandId),
		(_v, order) => (order ? 'Sent again' : ''),
		undefined,
		true,
		// someone else tried it first
		(error) => isApiError(error) && error.code === 'order_stock_not_short'
	);

/** An order to cancel, what it sends (the reason, and the money's choice when Go offered one) and the id of its submit. */
export interface CancelOrderSubmit {
	id: string;
	body: CancelOrderBody;
	commandId: string;
}

export const cancelOrderMutation = () =>
	orderWrite(
		({ id, body, commandId }: CancelOrderSubmit) => api.cancelOrder(id, body, commandId),
		'Order cancelled',
		(id) => [
			ordersKeys.invoice(id),
			ordersKeys.creditNotes(id),
			ordersKeys.payments(id),
			// the money it held is kept or refunded: the receipts, the customer's credit and the Home totals follow
			queryRoots.payments,
			queryRoots.home
		],
		true,
		// the choice Go offered, or the money on the order, is not what the screen showed (the order is read again)
		(error) =>
			error instanceof ValidationError
				? error.fields.money !== undefined
				: error instanceof ConflictError
	);

/** A step the order waits for, asked again under the id of its press; the answer is the order (null: done, read again). */
export interface OrderStepSubmit {
	id: string;
	commandId: string;
}

export const retryOrderCancellationMutation = () =>
	orderWrite(
		({ id, commandId }: OrderStepSubmit) => api.retryOrderCancellation(id, commandId),
		(_v, order) => (order ? 'Sent again' : '')
	);

export const retryStockReleaseMutation = () =>
	orderWrite(
		({ id, commandId }: OrderStepSubmit) => api.retryStockRelease(id, commandId),
		(_v, order) => (order ? 'Sent again' : '')
	);

export const completeOrderMutation = () =>
	orderWrite(
		(v: { id: string }) => api.completeOrder(v.id),
		'Order completed',
		() => [],
		false
	);

/**
 * Everything an invoice, a payment or a credit note changes on its order: the order (state, totals), what was received,
 * the invoice, the credit notes, and the lists that show the order. Go answers these writes with their own envelope,
 * never the order, or 204 once the write committed: either way all of it is re-read.
 */
const orderRecords = (id: string) => [
	ordersKeys.order(id),
	ordersKeys.payments(id),
	ordersKeys.invoice(id),
	ordersKeys.creditNotes(id),
	ordersKeys.writeOffs(id),
	ordersKeys.orderLists(),
	// what customers owe (the Payments app's receivables) follows the invoices, payments, credit notes and write-offs
	queryRoots.payments
];

/** The toast of a write Go may answer with a number, or with nothing (204: committed, number not shown to this caller). */
const issued = (what: string, answer: { number_display: string } | null) =>
	answer ? `${what} ${answer.number_display} issued` : `${what} issued`;

export function generateInvoiceMutation() {
	return createResourceMutation({
		fn: (v: { id: string; commandId: string }) => api.generateInvoice(v.id, v.commandId),
		invalidate: (v) => orderRecords(v.id),
		invalidateOnError: (v, error) => (stockNotHeld(error) ? [ordersKeys.order(v.id)] : []),
		successToast: (_v, r) => issued('Invoice', r),
		// a refusal is said on the order itself (a record the invoice needs misses a field: the note names it)
		inlineErrors: true
	});
}

export function mintCreditNoteMutation() {
	return createResourceMutation({
		fn: (v: { id: string; req: MintCreditNoteBody; commandId: string }) =>
			api.mintCreditNote(v.id, v.req, v.commandId),
		invalidate: (v) => orderRecords(v.id),
		successToast: (_v, r) => issued('Credit note', r),
		inlineErrors: true
	});
}

/** A write-off: posted at once within the caller's limit, else sent for approval. Every order read refreshes. */
export function postWriteOffMutation() {
	return createResourceMutation({
		fn: (v: { id: string; req: { amount_paise: number; reason: string }; commandId: string }) =>
			api.postWriteOff(v.id, v.req, v.commandId),
		invalidate: (v) => [...orderRecords(v.id), queryRoots.approvals],
		successToast: (_v, r) =>
			r?.status === 'pending_approval' ? 'Write-off sent for approval' : 'Write-off posted',
		inlineErrors: true
	});
}

export function reverseWriteOffMutation() {
	return createResourceMutation({
		fn: (v: { id: string; writeOffId: string; req: { reason: string }; commandId: string }) =>
			api.reverseWriteOff(v.id, v.writeOffId, v.req, v.commandId),
		invalidate: (v) => [...orderRecords(v.id), queryRoots.approvals],
		successToast: 'Write-off reversed',
		inlineErrors: true
	});
}

export function reverseRefundMutation() {
	return createResourceMutation({
		fn: (v: { id: string; paymentId: string; req: { reason: string }; commandId: string }) =>
			api.reverseRefund(v.id, v.paymentId, v.req, v.commandId),
		invalidate: (v) => orderRecords(v.id),
		successToast: 'Refund taken back',
		inlineErrors: true
	});
}

/** Ask for the quotation's discount to be approved: the quotation (its approval state) and the boxes refresh. */
export function requestDiscountApprovalMutation() {
	return createResourceMutation({
		fn: (v: { id: string; reason: string }) => api.requestDiscountApproval(v.id, v.reason),
		invalidate: (v) => [ordersKeys.quotation(v.id), queryRoots.approvals],
		successToast: 'Sent for approval',
		inlineErrors: true
	});
}

/** A new quote: Go answers its id; the quote lists refresh. */
export function createQuotationMutation() {
	return createResourceMutation({
		fn: (req: Parameters<typeof api.createQuotation>[0]) => api.createQuotation(req),
		invalidate: () => [ordersKeys.quotationLists()],
		successToast: 'Quotation created',
		inlineErrors: true
	});
}

export function reviseQuotationMutation() {
	return createResourceMutation({
		fn: (v: { id: string; req: Parameters<typeof api.reviseQuotation>[1] }) =>
			api.reviseQuotation(v.id, v.req),
		writes: (v, q) => [[ordersKeys.quotation(v.id), q]],
		invalidate: () => [ordersKeys.quotationLists()],
		successToast: 'Revision saved',
		inlineErrors: true
	});
}

export function rejectQuotationMutation() {
	return createResourceMutation({
		fn: (v: { id: string; reason: string }) => api.rejectQuotation(v.id, v.reason),
		writes: (v, q) => [[ordersKeys.quotation(v.id), q]],
		invalidate: () => [ordersKeys.quotationLists()],
		successToast: 'Quotation rejected',
		inlineErrors: true
	});
}

/** Approving makes an order: the quote and both lists are re-read; the caller opens the new order. */
export function approveQuotationMutation() {
	return createResourceMutation({
		fn: (v: { id: string }) => api.approveQuotation(v.id),
		invalidate: (v) => [
			ordersKeys.quotation(v.id),
			ordersKeys.quotationLists(),
			ordersKeys.orderLists()
		],
		successToast: 'Quotation approved. The order is ready.',
		inlineErrors: true
	});
}

export { exportOrders, exportQuotations, exportCustomerAccounts } from './api';
