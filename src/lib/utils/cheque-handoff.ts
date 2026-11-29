/**
 * The hand-off from "record a payment" to the cheque register. A cheque is not money until it clears, so it is never
 * recorded as an immediate payment: choosing "cheque" in the payment dialog closes it and opens the Record cheque sheet
 * of the Payments app, filled with the customer, the order and the amount. The page that opens the sheet reads these
 * query parameters, opens it, and takes them off the address again. Orders and Payments both use it, so it sits here.
 */
import { isUuid } from './uuid.ts';

export interface ChequeHandoff {
	customer_lead_id: string;
	customer_name: string;
	/** The order the cheque is for: its invoice is offered first. */
	order_id?: string;
	/** What the cheque is for, in paise. */
	amount_paise?: number;
}

const KEYS = ['cheque_for', 'cheque_name', 'cheque_order', 'cheque_amount'] as const;

/** `at` (a path, with the filters already in its query) with `?cheque_for=...` added. */
export function chequeHandoffHref(at: string, h: ChequeHandoff): string {
	const [path, search = ''] = at.split('?');
	const q = new URLSearchParams(withoutChequeHandoff(search));
	q.set('cheque_for', h.customer_lead_id);
	q.set('cheque_name', h.customer_name);
	if (h.order_id) q.set('cheque_order', h.order_id);
	if (h.amount_paise && h.amount_paise > 0)
		q.set('cheque_amount', String(Math.trunc(h.amount_paise)));
	return `${path}?${q}`;
}

/** The hand-off the address carries, or null: only a real customer id opens the sheet. */
export function readChequeHandoff(params: Pick<URLSearchParams, 'get'>): ChequeHandoff | null {
	const customer = params.get('cheque_for');
	if (!customer || !isUuid(customer)) return null;
	const order = params.get('cheque_order');
	const amount = Number(params.get('cheque_amount'));
	return {
		customer_lead_id: customer,
		customer_name: (params.get('cheque_name') ?? '').slice(0, 150),
		order_id: order && isUuid(order) ? order : undefined,
		amount_paise: Number.isSafeInteger(amount) && amount > 0 ? amount : undefined
	};
}

/** The same address without the hand-off (the sheet was opened or closed). */
export function withoutChequeHandoff(search: string): string {
	const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
	for (const k of KEYS) q.delete(k);
	const rest = q.toString();
	return rest ? `?${rest}` : '';
}
