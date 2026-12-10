/**
 * Payments' views and section nav, shared by its lists (`PaymentsApp`) and its Import inbox page: the payment views,
 * then the inbox for whoever may import customer accounts and opening bills (its entry in `nav.ts` decides who). A
 * leaf: the inbox page reads it without the app's own code.
 */
import { resolve } from '$app/paths';
import { NAV_ROUTES, canSee, visibleViews, type Caps } from '#lib/config/nav.ts';
import type { PaymentView } from './schemas';

export const PAYMENT_VIEWS: ReadonlyArray<{ view: PaymentView; label: string }> = [
	{ view: 'due', label: 'Due' },
	{ view: 'customers', label: 'Customers' },
	{ view: 'to-deposit', label: 'To deposit' },
	{ view: 'post-dated', label: 'Post-dated' },
	{ view: 'stale', label: 'Stale' },
	{ view: 'in-clearing', label: 'In clearing' },
	{ view: 'bounced', label: 'Bounced' },
	{ view: 'settled', label: 'Settled' },
	{ view: 'cleared', label: 'Cleared' },
	{ view: 'returned', label: 'Handed back' },
	{ view: 'slips', label: 'Deposit slips' }
];

export const PAYMENTS_NAV_LABEL = 'Payments views';

/**
 * The views for a caller who may read Payments, then the Import inbox for one who may import customer accounts and
 * opening bills (never inside a company's scope: `inTenantContext`, where the guard refuses it).
 */
export function paymentViews(
	caps: Caps,
	inTenantContext = false
): Array<{ href: string; label: string }> {
	const views = canSee(caps, NAV_ROUTES.payments, inTenantContext) ? PAYMENT_VIEWS : [];
	return [
		...views.map((v) => ({
			href: resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: v.view }),
			label: v.label
		})),
		...visibleViews(['paymentsImportInbox'], caps, inTenantContext)
	];
}
