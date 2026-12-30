/**
 * The order's advance (the company's `payment.advance_mode`): the journey it walks, its one next action, what the
 * advance tray and the dispatch gate say. Go judges both gates (`met`); the web only words its figures.
 */
import { ANY_ADVANCE_PAISE, formatDateTime, formatMoney } from '#lib/utils/format.ts';
import { journeyStones, type Stone } from '#lib/utils/journey-stones.ts';
import { ORDER_STATE_LABEL } from '#lib/utils/wire-labels.ts';
import { creditOverrideText } from './credit-copy';
import type { OrderDto, OrderState } from './schemas';

/** Go's journey after approval, in order. */
const JOURNEY: ReadonlyArray<OrderState> = [
	'quotation_approved',
	'token_paid',
	'confirmed',
	'packed',
	'invoiced',
	'dispatched',
	'delivered',
	'complete'
];

export const advanceDue = (o: Pick<OrderDto, 'advance'>): boolean =>
	(o.advance?.required_paise ?? 0) > 0;

/**
 * The advance asks for any payment and names no sum. Read from the sum as well as the mode: a confirmed order keeps
 * the sum it was confirmed against when the company's mode changes.
 */
const namesNoSum = (a: NonNullable<OrderDto['advance']>): boolean =>
	a.mode === 'any_amount' || a.required_paise === ANY_ADVANCE_PAISE;

/** What the advance sheet starts from; nothing when no sum is named. */
export const advanceShortfall = (o: Pick<OrderDto, 'advance'>): number | undefined =>
	!o.advance || namesNoSum(o.advance)
		? undefined
		: Math.max(0, o.advance.required_paise - o.advance.paid_paise);

/** The stones of the order stepper. A cancelled order shows its journey pending and a Cancelled stone in error. */
export function orderStones(o: Pick<OrderDto, 'state' | 'advance'>): Stone<OrderState>[] {
	const { state } = o;
	// an order that owes no advance, and never stood on the stone, walks past it
	const walksAdvance = state === 'token_paid' || advanceDue(o) || (o.advance?.paid_paise ?? 0) > 0;
	// an order being dispatched stands on the Dispatched stone, which says so until the saga settles
	return journeyStones(
		walksAdvance ? JOURNEY : JOURNEY.filter((s) => s !== 'token_paid'),
		state === 'dispatching' ? 'dispatched' : state,
		(s) =>
			s === 'dispatched' && state === 'dispatching'
				? ORDER_STATE_LABEL[state]
				: ORDER_STATE_LABEL[s],
		'cancelled'
	);
}

export type OrderActionKey = 'advance' | 'confirm' | 'pack' | 'invoice' | 'complete';

export interface OrderAction {
	key: OrderActionKey;
	label: string;
	/** why Go would refuse it now: the button shows, disabled, with this beside it */
	disabledReason?: string;
}

const CONFIRM: OrderAction = { key: 'confirm', label: 'Confirm order' };

const NEXT: Partial<Record<OrderState, OrderAction>> = {
	quotation_approved: CONFIRM,
	token_paid: CONFIRM,
	confirmed: { key: 'pack', label: 'Pack order' },
	packed: { key: 'invoice', label: 'Generate invoice' },
	delivered: { key: 'complete', label: 'Complete order' }
};

/**
 * The ONE primary action of an order. Dispatch and delivery belong to the Dispatch app (a consignment note moves an
 * invoiced order on), so an invoiced or dispatched order has none here. Go still decides: a state the screen shows
 * stale is a 409 the caller reads.
 */
export function nextOrderAction(
	o: Pick<OrderDto, 'state' | 'advance' | 'stock_state'>
): OrderAction | null {
	const next = NEXT[o.state] ?? null;
	const short = advanceDue(o) && !o.advance?.met;
	if (o.state === 'quotation_approved' && short) return { key: 'advance', label: 'Record advance' };
	// Go takes one token per order, at `quotation_approved`: a short one is said, never asked for again
	if (o.state === 'token_paid' && short && o.advance) {
		const { paid_paise, required_paise } = o.advance;
		return {
			...CONFIRM,
			disabledReason:
				required_paise === ANY_ADVANCE_PAISE
					? 'No advance has been received.'
					: `The advance recorded is short: ${formatMoney(paid_paise)} of ${formatMoney(required_paise)}`
		};
	}
	if (next?.key === 'pack' && o.stock_state !== 'held')
		return { ...next, disabledReason: 'Pack waits until the stock is held.' };
	return next;
}

export interface AdvanceTrayVm {
	line: string;
	waived?: string;
	tone: 'neutral' | 'warning';
}

export function advanceTray(
	o: Pick<OrderDto, 'state' | 'advance' | 'credit_override'>
): AdvanceTrayVm | null {
	const a = o.advance;
	if (!a || !advanceDue(o)) return null;
	// a cancelled order owes nothing: only money received or a waiver is still worth saying
	if (o.state === 'cancelled' && a.paid_paise === 0 && !a.waived) return null;
	const override = o.credit_override;
	return {
		line: namesNoSum(a)
			? `Any advance received: ${formatMoney(a.paid_paise)}`
			: `Advance ${formatMoney(a.paid_paise)} of ${formatMoney(a.required_paise)} received`,
		...(a.waived && override
			? { waived: `Waived by ${creditOverrideText(override, formatDateTime(override.at))}` }
			: {}),
		tone: a.met ? 'neutral' : 'warning'
	};
}

const GATE_WAITS_FOR = { full_payment: 'full payment', advance_met: 'the advance' } as const;

/** What an invoiced order's dispatch still waits for; Go also sends the gate after dispatch, which says nothing. */
export function dispatchGateTray(o: Pick<OrderDto, 'state' | 'dispatch_gate'>): string | null {
	const gate = o.dispatch_gate;
	if (o.state !== 'invoiced' || !gate || gate.met || gate.rule === 'none') return null;
	const due = Math.max(0, gate.needed_paise - gate.counted_paise);
	const waits = `Dispatch waits for ${GATE_WAITS_FOR[gate.rule]}`;
	// no sum to say: the invoice's balance is not open yet (Go sends 0 needed), or any payment will do
	const unnamed =
		due === 0 || (gate.rule === 'advance_met' && gate.needed_paise === ANY_ADVANCE_PAISE);
	return unnamed ? `${waits}.` : `${waits}: ${formatMoney(due)} due`;
}
