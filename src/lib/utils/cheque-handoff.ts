/**
 * The hand-off from "record a payment" to the cheque register. A cheque is not money until it clears, so it is never
 * recorded as an immediate payment: choosing "cheque" in the payment dialog closes it and opens the Record cheque sheet
 * of the Payments app, filled with the customer, the order and the amount.
 *
 * The hand-off travels in the navigation's `page.state`, never in the address: a customer's name, the amount and the
 * customer's id stay out of the URL bar, the history list and a copied link (CLAUDE.md rule 10). The page that opens
 * the sheet reads it from `page.state` and clears it again when the sheet closes.
 */
import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { ResolvedPathname } from '$app/types';
import { isUuid } from './uuid.ts';

export interface ChequeHandoff {
	customer_lead_id: string;
	customer_name: string;
	/** The order the cheque is for: its invoice is offered first. */
	order_id?: string;
	/** What the cheque is for, in paise. */
	amount_paise?: number;
}

/**
 * Opens the Record cheque sheet of the Payments app for a customer. `at` is a path (its filters in the query, never the
 * hand-off); on the very page the person is on, the sheet opens in place (a shallow entry), from another page it
 * navigates there.
 */
export function openChequeHandoff(at: string, h: ChequeHandoff): void {
	const here = `${page.url.pathname}${page.url.search}`;
	const inPlace = at === here;
	void goto(at as ResolvedPathname, {
		state: { ...(inPlace ? page.state : {}), chequeHandoff: h },
		...(inPlace ? { shallow: true } : {})
	});
}

/** The hand-off the page's state carries, or null: only a real customer id opens the sheet. */
export function readChequeHandoff(state: App.PageState): ChequeHandoff | null {
	const h = state.chequeHandoff;
	if (!h || !isUuid(h.customer_lead_id)) return null;
	const amount = h.amount_paise;
	return {
		customer_lead_id: h.customer_lead_id,
		customer_name: (h.customer_name ?? '').slice(0, 150),
		order_id: h.order_id && isUuid(h.order_id) ? h.order_id : undefined,
		amount_paise:
			amount !== undefined && Number.isSafeInteger(amount) && amount > 0 ? amount : undefined
	};
}

/** The page's own state without the hand-off (the sheet was closed): the record open beside it stays open. */
export function withoutChequeHandoff(state: App.PageState): App.PageState {
	const rest = { ...state };
	delete rest.chequeHandoff;
	return rest;
}
