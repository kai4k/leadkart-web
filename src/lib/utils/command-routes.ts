/**
 * The money and stock POSTs Go refuses without `X-Command-Id` (400 `idempotency.command_id_required`): a copy of
 * leadkart-go `internal/host/command_routes.go`. The test beside it holds the list to the pinned OpenAPI. `{}` is an id.
 */
import { isUuid } from './uuid.ts';

export const COMMAND_ID_ROUTES: readonly string[] = [
	'v1/dispatch/consignment-notes/dispatches',
	'v1/dispatch/consignment-notes/{}/dispatch',
	'v1/dispatch/consignment-notes/{}/redispatch',
	'v1/dispatch/consignment-notes/{}/in-transit',
	'v1/dispatch/consignment-notes/{}/delivered',
	'v1/dispatch/consignment-notes/{}/failed',
	'v1/inventory/products/{}/batches',
	'v1/inventory/batches/{}/movements',
	'v1/inventory/batches/{}/corrections',
	'v1/inventory/adjustment-requests',
	'v1/inventory/adjustment-requests/{}/approve',
	'v1/inventory/stock-counts/{}/approve',
	'v1/marketplace/purchases',
	'v1/marketplace/checkouts',
	'v1/marketplace/purchases/{}/retry',
	'v1/orders/receipts',
	'v1/orders/receipts/{}/cancellations',
	'v1/orders/receipts/{}/retry',
	'v1/orders/receipts/{}/cancellations/retry',
	'v1/orders/receipts/{}/effect-dismissals',
	'v1/orders/receipts/{}/refunds',
	'v1/orders/advance-refunds/{}/reversals',
	'v1/orders/credit-applications',
	'v1/orders/credit-applications/{}/reversals',
	'v1/orders/imports/{}/credit-applications',
	'v1/orders/cheques',
	'v1/orders/cheques/{}/deposits',
	'v1/orders/cheques/{}/clearances',
	'v1/orders/cheques/{}/bounces',
	'v1/orders/cheques/{}/representations',
	'v1/orders/cheques/{}/returns',
	'v1/orders/cheques/{}/settlements',
	'v1/orders/deposit-slips/{}/deposits',
	'v1/orders/deposit-slips/{}/clearances',
	'v1/orders/opening-receivables/{}/credit-notes',
	'v1/orders/approvals/bulk-approve',
	'v1/orders/approvals/{}/approve',
	'v1/orders/orders/{}/confirm',
	'v1/orders/orders/{}/pack',
	'v1/orders/orders/{}/stock-reservations',
	'v1/orders/orders/{}/invoice',
	'v1/orders/orders/{}/cancel',
	'v1/orders/orders/{}/cancellations/retry',
	'v1/orders/orders/{}/stock-releases/retry',
	'v1/orders/orders/{}/payments',
	'v1/orders/orders/{}/credit-notes',
	'v1/orders/orders/{}/write-offs',
	'v1/purchase/bills',
	'v1/purchase/bills/{}/variance-acceptances',
	'v1/purchase/bills/{}/cancellations',
	'v1/purchase/payments',
	'v1/purchase/payments/{}/cancellations',
	'v1/purchase/imports/{}/credit-applications',
	'v1/purchase/credit-applications',
	'v1/purchase/credit-applications/{}/reversals',
	'v1/purchase/goods-receipts',
	'v1/purchase/goods-receipts/{}/retry',
	'v1/purchase/goods-receipts/{}/cancellations',
	'v1/purchase/goods-receipts/{}/cancellations/retry',
	'v1/purchase/debit-notes',
	'v1/purchase/debit-notes/{}/credit-notes',
	'v1/purchase/debit-notes/{}/retry',
	'v1/purchase/job-work-challans',
	'v1/purchase/job-work-challans/{}/receipts',
	'v1/purchase/materials/{}/adjustments'
];

const ROUTES = COMMAND_ID_ROUTES.map((route) => route.split('/'));

/** Whether this path (no `/api`, with or without a leading slash) is one of them. */
export function needsCommandId(path: string): boolean {
	const parts = path.replace(/^\//, '').split('/');
	return ROUTES.some(
		(route) =>
			route.length === parts.length &&
			route.every((segment, i) => (segment === '{}' ? isUuid(parts[i]) : segment === parts[i]))
	);
}
