/**
 * Where a Home row leads: the app's entry, but only for an app the caller may open. An app they may not open
 * has no link at all (the row is plain), so Home never offers a door that is shut. Pure, so the Home screen reads
 * it once and hands it down through context.
 */
import { getContext, setContext } from 'svelte';
import { resolve } from '$app/paths';
import { appHref, canSee, NAV_ROUTES, visibleApps, type AppKey } from '#lib/config/nav.ts';
import type { Capabilities } from '#lib/features/auth/index.ts';

/**
 * What a Home row or footer can lead to: an app's entry, the approver's queue (the Team app's "To approve"), or the
 * orders list filtered to the packed orders (the invoices to raise: the set Go counts), or the Leads app's follow-ups
 * due today.
 */
export type HomeLinkKey =
	| AppKey
	| 'approvals'
	| 'discountApprovals'
	| 'writeOffApprovals'
	| 'emailChangeApprovals'
	| 'invoicesToRaise'
	| 'followUpsToday'
	| 'dailyReport'
	| keyof typeof PEOPLE_LINKS
	| PaymentLinkKey
	| PurchaseLinkKey;

/** The sections of the Purchase app a Home counter opens, each under the catalogue's own rule for that section. */
const PURCHASE_LINKS = {
	purchaseOrders: NAV_ROUTES.purchaseOrders,
	purchaseReceipts: NAV_ROUTES.purchaseReceipts,
	purchaseBills: NAV_ROUTES.purchaseBills,
	purchaseMaterials: NAV_ROUTES.purchaseMaterials
} as const;
type PurchaseLinkKey = keyof typeof PURCHASE_LINKS;

/** The people queues a Home line opens, each under its page's own rule. */
const PEOPLE_LINKS = {
	leaveToApprove: ['teamLeave', '?box=to_decide'],
	correctionsToDecide: ['teamCorrections', '?box=to_decide'],
	reportsToReview: ['teamReports', '?box=to_review'],
	tasksToReview: ['tasks', '?view=to-review']
} as const;

/** The sets of the Payments app a Home card or row opens: the overdue invoices and the cheque lists. */
const PAYMENT_LINKS = {
	overdueInvoices: 'due?status=overdue',
	chequesToDeposit: 'to-deposit',
	chequesPostDated: 'post-dated',
	chequesInClearing: 'in-clearing',
	chequesBounced: 'bounced'
} as const;
type PaymentLinkKey = keyof typeof PAYMENT_LINKS;
export type AppLinks = Partial<Record<HomeLinkKey, string>>;

export function appLinksOf(
	caps: Capabilities | null | undefined,
	inTenantContext: boolean
): AppLinks {
	const links: AppLinks = {};
	for (const app of visibleApps(caps, inTenantContext)) {
		links[app.key] = appHref(app, caps, inTenantContext);
	}
	// the queue of requests awaiting the caller's decision: the catalogue's own rule for the Approvals route (its
	// context and access: the page is open to every member of their own company, and Go answers
	// `tenant_scope_not_supported` inside another company's scope), the `queue` box of it
	if (canSee(caps, NAV_ROUTES.approvals, inTenantContext)) {
		const queue = (kind: 'permissions' | 'discounts' | 'write-offs' | 'email-changes') =>
			resolve('/(app)/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]', {
				box: 'queue',
				kind
			});
		links.approvals = queue('permissions');
		links.discountApprovals = queue('discounts');
		links.writeOffApprovals = queue('write-offs');
		links.emailChangeApprovals = queue('email-changes');
	}
	// the invoices to raise are Go's packed orders: the orders list (its own route rule) filtered to that state
	if (canSee(caps, NAV_ROUTES.orders, inTenantContext)) {
		links.invoicesToRaise = `${resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'orders' })}?status=packed`;
	}
	// the reminders that remind me, as the follow-ups worklist lists them: today's, under the Leads app's own rule
	if (canSee(caps, NAV_ROUTES.leads, inTenantContext)) {
		links.followUpsToday = `${resolve('/(app)/leads/followups/[[id=uuid]]', {})}?due=today`;
	}
	// each set of the Payments app is a path of its own (the page's rule is the catalogue's, as for the app entry)
	if (canSee(caps, NAV_ROUTES.payments, inTenantContext)) {
		for (const [key, to] of Object.entries(PAYMENT_LINKS) as [PaymentLinkKey, string][]) {
			const [view = '', query] = to.split('?');
			const path = resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', {
				view: view as 'due' | 'to-deposit' | 'post-dated' | 'in-clearing' | 'bounced'
			});
			links[key] = query ? `${path}?${query}` : path;
		}
	}
	for (const [key, [route, query]] of Object.entries(PEOPLE_LINKS) as [
		keyof typeof PEOPLE_LINKS,
		(typeof PEOPLE_LINKS)[keyof typeof PEOPLE_LINKS]
	][]) {
		if (canSee(caps, NAV_ROUTES[route], inTenantContext)) {
			links[key] = `${NAV_ROUTES[route].href}${query}`;
		}
	}
	if (canSee(caps, NAV_ROUTES.teamReports, inTenantContext)) {
		links.dailyReport = NAV_ROUTES.teamReports.href;
	}
	for (const [key, route] of Object.entries(PURCHASE_LINKS) as [
		PurchaseLinkKey,
		(typeof PURCHASE_LINKS)[PurchaseLinkKey]
	][]) {
		if (canSee(caps, route, inTenantContext)) links[key] = route.href;
	}
	return links;
}

const KEY = Symbol('home-app-links');

/** The Home screen provides the links once; every widget below reads them. */
export function provideAppLinks(read: () => AppLinks): void {
	setContext(KEY, read);
}

export function useAppLinks(): () => AppLinks {
	return getContext<() => AppLinks>(KEY) ?? (() => ({}));
}
