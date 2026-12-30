/**
 * What an order is still waiting for, and the words for it: pure, from the order Go read. A token, the stock of an
 * order sent back to quotation, the settlement of a cancelled order's money and the opening of an invoice's balance all
 * arrive by event, so the order answers before they land. The screen says so, never shows the old figure as final, and
 * reads the order again until the wait is over (`orderQuery` polls while `orderWait` is not null).
 */
import type { OrderDto } from './schemas';

export type OrderWait = 'token' | 'applying' | 'stock' | 'settlement' | 'receivable';

type WaitFacts = Pick<
	OrderDto,
	'state' | 'token' | 'stock' | 'stock_release' | 'cancellation' | 'receivable'
>;

/** The states an invoice exists in: the order has a receivable once Go has opened it. */
const INVOICED = new Set<OrderDto['state']>([
	'invoiced',
	'dispatching',
	'dispatched',
	'delivered',
	'complete'
]);

/**
 * The first step the order waits for: its token is not taken yet; the token is being set against the invoice; the stock
 * is being released; the cancelled order's money is settling; or the invoice has no balance yet (asked only of a reader
 * of invoices, who is the one who would see it).
 */
export function orderWait(o: WaitFacts, readsInvoices: boolean): OrderWait | null {
	if (o.token?.kind === 'receipt' && o.token.earmark === 'pending') return 'token';
	if (o.token?.applying) return 'applying';
	if (o.stock_release) return 'stock';
	if (o.cancellation?.settlement === 'pending') return 'settlement';
	if (readsInvoices && INVOICED.has(o.state) && !o.receivable) return 'receivable';
	return null;
}

/**
 * The order is read again while it waits (`orderWait`), and while Inventory has not yet answered its stock request:
 * that wait is said by the stock tray (`order-stock-tray.ts`), not by the order's own.
 */
export const orderMoving = (o: WaitFacts, readsInvoices: boolean): boolean =>
	orderWait(o, readsInvoices) !== null || o.stock?.state === 'awaiting';

const WAITING: Readonly<Record<OrderWait, string>> = {
	token: 'Taking the advance…',
	applying: 'Setting the advance against the invoice…',
	stock: 'Releasing stock…',
	settlement: "Settling the customer's money…",
	receivable: "Opening the invoice's balance…"
};

/** What the tray says while the wait is on. */
export const orderWaitText = (wait: OrderWait): string => WAITING[wait];

/** Go says the wait has run past five minutes: the tray turns to a warning, and Try again is offered where there is one. */
export function orderWaitStalled(o: WaitFacts, wait: OrderWait): boolean {
	if (wait === 'token' || wait === 'applying') return o.token?.stalled === true;
	if (wait === 'stock') return o.stock_release?.stalled === true;
	if (wait === 'settlement') return o.cancellation?.stalled === true;
	return false;
}

/**
 * The status the settling poll compares: a read that finds another one marks the lists and the money reads stale. It is
 * every field a wait changes, so a token taken, a release done and a settlement landed each count once.
 */
export const orderStatus = (o: WaitFacts & Pick<OrderDto, 'stalled_receipts'>): string =>
	[
		o.state,
		o.token?.earmark ?? '',
		o.token?.applying ? 'applying' : '',
		o.stock_release ? 'stock' : '',
		o.stock?.state ?? '',
		o.cancellation?.settlement ?? '',
		o.receivable ? 'receivable' : '',
		o.stalled_receipts?.length ?? 0
	].join('|');
