/**
 * The labels of the lead stages and the order states Go names: one table each, read by the Leads and Orders apps
 * (typed over their own enums there) and by Home, which only has the wire string and must not import an app to word
 * it. A leaf: no feature, no state.
 */

export const LEAD_STAGE_LABEL = {
	new: 'New',
	contacted: 'Contacted',
	interested: 'Interested',
	negotiation: 'Negotiation',
	converted: 'Converted',
	lost: 'Lost',
	merged: 'Merged'
} as const;

export const ORDER_STATE_LABEL = {
	quotation_draft: 'Quote draft',
	quotation_approved: 'Quote approved',
	token_paid: 'Advance paid',
	confirmed: 'Confirmed',
	packed: 'Packed',
	invoiced: 'Invoiced',
	dispatching: 'Dispatching',
	dispatched: 'Dispatched',
	delivered: 'Delivered',
	complete: 'Complete',
	cancelled: 'Cancelled'
} as const;

function labelOf(table: Readonly<Record<string, string>>, wire: string): string {
	return Object.hasOwn(table, wire) ? (table[wire] ?? wire) : wire;
}

/** The label of a lead stage Go named, for a reader that only has the wire string: an unknown stage shows as sent. */
export const leadStageLabel = (stage: string): string => labelOf(LEAD_STAGE_LABEL, stage);

/** The label of an order state Go named, for a reader that only has the wire string: an unknown state shows as sent. */
export const orderStateLabel = (state: string): string => labelOf(ORDER_STATE_LABEL, state);

export const CALL_OUTCOME_LABEL = {
	connected: 'Connected',
	no_answer: 'No answer',
	busy: 'Busy',
	wrong_number: 'Wrong number',
	not_interested: 'Not interested',
	interested: 'Interested',
	callback_requested: 'Callback requested',
	converted: 'Converted',
	other: 'Other'
} as const;
