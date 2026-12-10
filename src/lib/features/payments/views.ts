/**
 * Payments' section nav, shared by its lists (`PaymentsApp`) and its Import inbox page: the payment views, then the
 * inbox for whoever may import customer accounts and opening bills (its entry in `nav.ts` decides who).
 */
import { resolve } from '$app/paths';
import { visibleViews, type Caps } from '#lib/config/nav.ts';
import { PAYMENT_VIEWS } from './view-models';

export const PAYMENTS_NAV_LABEL = 'Payments views';

export function paymentViews(caps: Caps): Array<{ href: string; label: string }> {
	return [
		...PAYMENT_VIEWS.map((v) => ({
			href: resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: v.view }),
			label: v.label
		})),
		...visibleViews(['paymentsImportInbox'], caps)
	];
}
