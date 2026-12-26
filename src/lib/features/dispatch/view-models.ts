/**
 * Pure transforms for dispatch screens: no async, no DOM. The transition table mirrors Go's domain
 * (`consignmentnote/status.go`): the web only decides what to OFFER; Go answers 409 `invalid_status_transition`
 * for anything else. The five dispatch refusals (`order_not_invoiced`, `order_stock_*`) arrive on a `dispatch_failed`
 * note and come with their own copy from the code table.
 */
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import { formatDate, formatDateTime, formatMoney } from '#lib/utils/format.ts';
import { serverSearchText } from '#lib/utils/search-text.ts';
import type { ConsignmentNote, ConsignmentStatus, ListNotesParams } from './schemas';

// ── The app's views (its section nav) ───────────────────────────────

/** A view of the Dispatch app, by the name in its path (`/dispatch/in-transit`). */
export type DispatchView =
	| 'all'
	| 'pending'
	| 'dispatch-failed'
	| 'dispatched'
	| 'in-transit'
	| 'delivered'
	| 'failed'
	| 'withdrawn';

/** The section nav, in the order a note walks its statuses; each view is Go's `?status=` (All sends none). */
export const DISPATCH_VIEWS: ReadonlyArray<{
	id: DispatchView;
	label: string;
	status?: ConsignmentStatus;
}> = [
	{ id: 'all', label: 'All notes' },
	{ id: 'pending', label: 'Pending', status: 'pending' },
	{ id: 'dispatch-failed', label: 'Dispatch failed', status: 'dispatch_failed' },
	{ id: 'dispatched', label: 'Dispatched', status: 'dispatched' },
	{ id: 'in-transit', label: 'In transit', status: 'in_transit' },
	{ id: 'delivered', label: 'Delivered', status: 'delivered' },
	{ id: 'failed', label: 'Failed', status: 'failed' },
	{ id: 'withdrawn', label: 'Withdrawn', status: 'withdrawn' }
];

export const dispatchViewStatus = (view: DispatchView): ConsignmentStatus | undefined =>
	DISPATCH_VIEWS.find((v) => v.id === view)?.status;

/** What each view says when it holds no note (keyed per view: a new view is a new entry, not a branch). */
export const DISPATCH_EMPTY: Readonly<
	Record<DispatchView, { title: string; description: string }>
> = {
	all: {
		title: 'No consignment notes yet',
		description: 'A note appears here when an order is packed and waits to be dispatched.'
	},
	pending: { title: 'Nothing waiting to go', description: 'Every packed order has left.' },
	'dispatch-failed': {
		title: 'No failed dispatches',
		description: 'A note whose dispatch was refused is kept here until it is sent again.'
	},
	dispatched: {
		title: 'Nothing just dispatched',
		description: 'A note is here between leaving and being on the road.'
	},
	'in-transit': { title: 'Nothing on the road', description: 'No consignment is in transit.' },
	delivered: { title: 'Nothing delivered yet', description: 'Delivered notes are kept here.' },
	failed: {
		title: 'No failed deliveries',
		description: 'A note the carrier could not deliver is kept here.'
	},
	withdrawn: {
		title: 'No withdrawn notes',
		description: 'A note is here when its order went back to its quotation before dispatch.'
	}
};

const STATUS: Readonly<Record<ConsignmentStatus, { label: string; variant: BadgeVariant }>> = {
	pending: { label: 'Pending', variant: 'warning' },
	// the order went back to quotation after its pack: the note waits for the next pack
	withdrawn: { label: 'Withdrawn', variant: 'neutral' },
	dispatching: { label: 'Dispatching', variant: 'info' },
	dispatch_failed: { label: 'Dispatch failed', variant: 'danger' },
	dispatched: { label: 'Dispatched', variant: 'info' },
	in_transit: { label: 'In transit', variant: 'info' },
	delivered: { label: 'Delivered', variant: 'success' },
	failed: { label: 'Failed', variant: 'danger' }
};

export function consignmentStatus(status: ConsignmentStatus): {
	label: string;
	variant: BadgeVariant;
} {
	return STATUS[status];
}

export type TransitionKind = 'dispatch' | 'in_transit' | 'delivered' | 'failed';

/**
 * What a note in `status` may do next (Go): pending and dispatch_failed -> dispatch (the saga settles it);
 * dispatching and withdrawn -> nothing by hand (a withdrawn note is pending again at the order's next pack); dispatched -> in_transit, delivered or failed; in_transit -> delivered or failed; a failed note is sent again or its goods taken back (not a transition).
 */
const NEXT: Readonly<Record<ConsignmentStatus, readonly TransitionKind[]>> = {
	pending: ['dispatch'],
	withdrawn: [],
	dispatching: [],
	dispatch_failed: ['dispatch'],
	dispatched: ['in_transit', 'delivered', 'failed'],
	in_transit: ['delivered', 'failed'],
	delivered: [],
	failed: []
};

export function nextTransitions(status: ConsignmentStatus): readonly TransitionKind[] {
	return NEXT[status];
}

const TRANSITION_LABEL: Readonly<Record<TransitionKind, string>> = {
	dispatch: 'Mark dispatched',
	in_transit: 'Mark in transit',
	delivered: 'Mark delivered',
	failed: 'Mark failed'
};
export const transitionLabel = (kind: TransitionKind): string => TRANSITION_LABEL[kind];

export interface NoteActions {
	/** the one primary step (the one that moves the note on furthest), if any */
	main?: TransitionKind;
	/** a lesser step beside it (in transit, once dispatched) */
	others: TransitionKind[];
	/** failing ends the note: offered at the footer's start, apart from the rest */
	fail: boolean;
}

/** The footer of a note in `status`: Go's next steps, split into one main action, the rest, and failing. */
export function noteActions(status: ConsignmentStatus): NoteActions {
	const steps = nextTransitions(status).filter((s) => s !== 'failed');
	return {
		main: steps.at(-1),
		others: steps.slice(0, -1),
		fail: nextTransitions(status).includes('failed')
	};
}

/** The five reasons Go's saga refuses a dispatch: the screen words each from the code table. */
export type DispatchFailureCode = NonNullable<ConsignmentNote['dispatch_failure']>['code'];

/**
 * Why Go's saga refused a dispatch, and when (`dispatch_failure`, present only on a `dispatch_failed` note).
 * Null for any other note.
 */
export function dispatchFailure(
	note: Pick<ConsignmentNote, 'dispatch_failure'>
): { code: DispatchFailureCode; at: string } | null {
	const failure = note.dispatch_failure;
	return failure ? { code: failure.code, at: failure.failed_at } : null;
}

/**
 * A dispatch Go has not answered for five minutes (`stalled`) is sent again by the same press, with the docket the note
 * already holds: Try again, no dialog.
 */
export const canRetryDispatch = (
	note: Pick<ConsignmentNote, 'status' | 'stalled' | 'docket_number'>
): boolean => note.status === 'dispatching' && note.stalled === true && Boolean(note.docket_number);

/** Goods over the e-way threshold that left with no bill recorded. */
const LEFT: readonly ConsignmentStatus[] = ['dispatched', 'in_transit', 'delivered'];
/** A finished or withdrawn note takes no e-way bill (Go: 409 `note_closed`). */
const CLOSED: readonly ConsignmentStatus[] = ['delivered', 'failed', 'withdrawn'];

export const takesEwayBill = (note: Pick<ConsignmentNote, 'status'>): boolean =>
	!CLOSED.includes(note.status);

/** What an open note over the threshold says until its bill is recorded; a blocking company gets `danger`. */
export function ewayTray(
	note: Pick<ConsignmentNote, 'status' | 'eway_needed' | 'eway_enforcement'>
): { tone: 'warning' | 'danger'; line: string } | null {
	if (!note.eway_needed || !takesEwayBill(note)) return null;
	const line = 'Over ₹50,000: add the e-way bill';
	return note.eway_enforcement === 'block' && !LEFT.includes(note.status)
		? { tone: 'danger', line: `${line} before dispatch.` }
		: { tone: 'warning', line: `${line}.` };
}

export const dispatchBlockedByEway = (
	note: Pick<ConsignmentNote, 'eway_needed' | 'eway_enforcement'>
): boolean => note.eway_needed && note.eway_enforcement === 'block';

export interface NoteRowVm {
	/** the pill of a note that left without its e-way bill */
	flag?: string;
	id: string;
	title: string;
	sub: string;
	createdAt: string;
	statusLabel: string;
	statusVariant: BadgeVariant;
}

/**
 * A note is named by the order it ships and that order's customer, both Go's own fields (`SO-0412 · Gupta Pharma`).
 * Go sends `customer_name: ""` when the lead is gone and an empty number when the order is not found; the carrier names
 * the note then.
 */
export function noteTitle(
	n: Pick<ConsignmentNote, 'order_number_display' | 'customer_name' | 'carrier_name'>
): string {
	return [n.order_number_display, n.customer_name].filter(Boolean).join(' · ') || n.carrier_name;
}

/** One row of the notes list: the order and its customer, then the carrier, docket and load, with the status. */
export function noteRow(n: ConsignmentNote): NoteRowVm {
	const s = consignmentStatus(n.status);
	return {
		id: n.id,
		title: noteTitle(n),
		sub: [
			n.carrier_name,
			n.docket_number ?? 'No docket yet',
			`${n.box_count} ${n.box_count === 1 ? 'box' : 'boxes'}`,
			formatWeight(n.weight_grams),
			n.invoice_number,
			n.eway_value_paise === undefined ? undefined : formatMoney(n.eway_value_paise)
		]
			.filter(Boolean)
			.join(' · '),
		flag: n.eway_needed && LEFT.includes(n.status) ? 'Left without e-way bill' : undefined,
		createdAt: n.created_at,
		statusLabel: s.label,
		statusVariant: s.variant
	};
}

export interface StampLine {
	key: string;
	label: string;
	at: string;
}

/** The moments a note has reached, in order, for the detail's timeline. */
export function stampLines(note: ConsignmentNote): StampLine[] {
	const lines: Array<StampLine | null> = [
		{ key: 'created', label: 'Created', at: note.created_at },
		{ key: 'packed', label: 'Packed', at: note.packed_at },
		note.withdrawn_at ? { key: 'withdrawn', label: 'Withdrawn', at: note.withdrawn_at } : null,
		note.dispatched_at ? { key: 'dispatched', label: 'Dispatched', at: note.dispatched_at } : null,
		note.in_transit_at ? { key: 'in_transit', label: 'In transit', at: note.in_transit_at } : null,
		note.delivered_at ? { key: 'delivered', label: 'Delivered', at: note.delivered_at } : null,
		note.failed_at ? { key: 'failed', label: 'Failed', at: note.failed_at } : null
	];
	return lines.filter((l): l is StampLine => l !== null);
}

/**
 * What a note withdrawn when its order went back to its quotation says: it must not leave, and the order's next pack
 * opens it again. Null for a note that is not withdrawn.
 */
export function withdrawnTray(
	note: Pick<ConsignmentNote, 'status' | 'withdrawn_at'>
): string | null {
	if (note.status !== 'withdrawn') return null;
	const on = note.withdrawn_at ? ` ${formatDate(note.withdrawn_at)}` : '';
	return `Withdrawn${on}. Its order went back to its quotation, so it must not leave. Packing the order again opens this note again.`;
}

/**
 * The order was packed again while this note was dispatching (`pending_repack`): that second packing, named beside the
 * first and never in its place. While the dispatch runs it is what the note falls back on; on a dispatched or failed
 * note it is only a record. Null when there is none.
 */
export function repackLine(
	note: Pick<ConsignmentNote, 'status' | 'pending_repack'>
): string | null {
	const r = note.pending_repack;
	if (!r) return null;
	const boxes = `${r.box_count} ${r.box_count === 1 ? 'box' : 'boxes'}`;
	const line = `Packed again at ${formatDateTime(r.packed_at)}: ${boxes}, ${formatWeight(r.weight_grams)}, ${r.carrier_name}.`;
	return note.status === 'dispatching'
		? `${line} Used if this dispatch does not go through.`
		: line;
}

/** Weight as people read it: grams under a kilo, else kilograms to two places. */
export function formatWeight(grams: number): string {
	return grams < 1000 ? `${grams} g` : `${(grams / 1000).toFixed(2).replace(/\.?0+$/, '')} kg`;
}

// ── The list's query ────────────────────────────────────────────────

/** What the URL holds for the notes list (the status is the view's). */
export type DispatchUrlFilters = {
	carrier?: string[];
	failure_reason?: string[];
	created_from?: string;
	created_to?: string;
	dispatched_from?: string;
	dispatched_to?: string;
	eway?: string;
};

/** Page state: the order's lead owner and team, never the URL. */
export type DispatchPageFilters = { owner?: string[]; team?: string };

/** Go searches a docket or a customer's name from its start, from three characters. */
const SEARCH_FROM = 3;

/** A docket carries digits; a customer's name does not. */
export function noteSearchParams(typed: string): Pick<ListNotesParams, 'docket' | 'customer'> {
	const text = serverSearchText(typed, SEARCH_FROM);
	if (!text) return {};
	return /\d/.test(text) ? { docket: text } : { customer: text };
}

const entries = (values: string[] | undefined): string[] | undefined => {
	const kept = values?.map((v) => v.trim()).filter(Boolean);
	return kept?.length ? kept : undefined;
};

/** The query of a view: its status, the bar's filters, the owners, the typed text and the sort. Unset is not sent. */
export function dispatchListParams(
	view: DispatchView,
	url: DispatchUrlFilters,
	{ owner, team }: DispatchPageFilters = {},
	typed = '',
	sort?: string
): ListNotesParams {
	const params: ListNotesParams = {
		status: dispatchViewStatus(view),
		carrier: entries(url.carrier),
		failure_reason: entries(url.failure_reason),
		created_from: url.created_from,
		created_to: url.created_to,
		dispatched_from: url.dispatched_from,
		dispatched_to: url.dispatched_to,
		owner: entries(owner),
		team: team || undefined,
		eway: url.eway === 'missing' || url.eway === 'recorded' ? url.eway : undefined,
		...noteSearchParams(typed),
		sort
	};
	return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined));
}

export const DISPATCH_NO_MATCH = {
	title: 'No consignment notes match',
	description: 'Change the filters or the search to see more.'
};

/** An empty result, saying which of the two fields the typed text was searched in (Go reads one at a time). */
export function noteNoMatch(typed: string): typeof DISPATCH_NO_MATCH {
	const { docket, customer } = noteSearchParams(typed);
	const searched = docket
		? `Searched docket numbers starting with “${docket}”: text with a digit is read as a docket.`
		: customer
			? `Searched customer names starting with “${customer}”: add a digit to search dockets.`
			: undefined;
	return searched ? { ...DISPATCH_NO_MATCH, description: searched } : DISPATCH_NO_MATCH;
}

/** Why typed text is not searched yet; nothing once it is, or with nothing typed. */
export const noteSearchHint = (typed: string): string | undefined =>
	typed.trim() && !serverSearchText(typed, SEARCH_FROM)
		? 'Type 3 characters or more to search'
		: undefined;
