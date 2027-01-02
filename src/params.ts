import { defineParams } from '@sveltejs/kit/params';
import type { Gstr1Section } from '#lib/api/generated/contract/orders.ts';
import { isUuid } from '#lib/utils/uuid.ts';

/**
 * A matcher that admits only the listed names, typed as them: the route's `params` prop (`PageProps`) is then the
 * union (`'mine' | 'queue'`), so a page passes it on with no cast and no re-check.
 */
const oneOf =
	<const V extends string>(names: readonly V[]) =>
	(param: string): V | undefined =>
		(names as readonly string[]).includes(param) ? (param as V) : undefined;

/**
 * Route param matchers (`[id=uuid]`). A record id is a UUID: anything else (`/orders/quotations`) matches no
 * detail route, so it never reaches Go as an id and the app's not-found page answers it.
 */
export const params = defineParams({
	uuid: (param: string) => (isUuid(param) ? param : undefined),
	/** The views of the Leads app (`/leads/mine`): a section of its nav, so the open lead keeps its view in the path. */
	leadview: oneOf(['all', 'mine', 'unassigned', 'handover']),
	/** The lists under `/orders`: orders, quotations and schemes. */
	orderkind: oneOf(['orders', 'quotations', 'schemes', 'price-lists']),
	/** The lists of the Payments app (`/payments/to-deposit`): a section of its nav, so the open record keeps its list in the path. */
	paymentview: oneOf([
		'due',
		'customers',
		'receipts',
		'to-deposit',
		'post-dated',
		'stale',
		'in-clearing',
		'bounced',
		'settled',
		'cleared',
		'returned',
		'slips'
	]),
	/** The views of the Stock app (`/inventory/low`): a section of its nav, so the open product keeps its view in the path. */
	stockview: oneOf(['medicines', 'low', 'expiring', 'held', 'inactive', 'batches', 'movements']),
	/** The views of the Dispatch app (`/dispatch/in-transit`): a section of its nav, so the open note keeps its view in the path. */
	dispatchview: oneOf([
		'all',
		'pending',
		'dispatch-failed',
		'dispatched',
		'in-transit',
		'delivered',
		'failed',
		'withdrawn'
	]),
	/** The two boxes of the Approvals app: `/approvals/mine/…` (the caller's own) and `/approvals/queue/…` (to decide). */
	requestbox: oneOf(['mine', 'queue']),
	/** The kinds of the Approvals app: permission requests, quotation discounts, write-offs and email changes. */
	approvalkind: oneOf(['permissions', 'discounts', 'write-offs', 'email-changes', 'stock-changes']),
	/**
	 * The views of the Targets report (`/reports/targets/quarter`): a section of its nav, so the open member keeps its
	 * view in the path. "Set targets" is a route of its own (`/reports/targets/set`), guarded by its own permission.
	 */
	targetview: oneOf(['month', 'quarter']),
	/** GSTR-1's sections, as Go names them. */
	gstr1section: oneOf([
		'summary',
		'b2b',
		'b2cl',
		'b2cs',
		'cdnr',
		'cdnur',
		'nil',
		'hsn-b2b',
		'hsn-b2c',
		'docs'
	] satisfies (typeof Gstr1Section.options)[number][]),
	/** The reports behind one page (the GST returns have their own routes). */
	reportkey: oneOf([
		'sales-register',
		'day-book',
		'purchase-register',
		'purchase-lines',
		'itc-summary',
		'sales-lines',
		'sales-batches',
		'scheduled-drug-sales',
		'collections',
		'receivable-ageings',
		'discounts-write-offs',
		'cheque-bounces',
		'msme-outstandings',
		'stock-summaries',
		'stock-positions',
		'near-expiries',
		'dispatch-registers',
		'funnels',
		'lost-reasons',
		'lead-ageings',
		'hourly-calls'
	]),
	/** The views of the Marketplace app (`/marketplace/browse`): a section of its nav, so an open lead or purchase keeps its view in the path. */
	marketview: oneOf(['browse', 'purchases', 'wallet']),
	/** The record views of the Supply app (`/supply/queue`). Tiers and Pilots are folders of their own: they take no id. */
	supplyview: oneOf(['queue', 'contacts', 'uploads', 'catalogue'])
});
