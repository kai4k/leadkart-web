/**
 * Pure transforms for dispatch screens: no async, no DOM. The transition table mirrors Go's domain
 * (`consignmentnote/status.go`): the web only decides what to OFFER; Go answers 409 `invalid_status_transition`
 * for anything else, and the dispatch refusals (`order_not_invoiced`, `order_stock_*`) come with their own copy from
 * the code table.
 */
import type { ConsignmentNote, ConsignmentStatus } from './schemas';

type BadgeVariant = 'neutral' | 'info' | 'warning' | 'success' | 'danger';

const STATUS: Readonly<Record<ConsignmentStatus, { label: string; variant: BadgeVariant }>> = {
	pending: { label: 'Pending', variant: 'warning' },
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

/** What a note in `status` may do next (Go: pending -> dispatched|failed, dispatched -> in_transit|delivered|failed, in_transit -> delivered|failed). */
const NEXT: Readonly<Record<ConsignmentStatus, readonly TransitionKind[]>> = {
	pending: ['dispatch', 'failed'],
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

export interface StampLine {
	key: string;
	label: string;
	at: string;
}

/** The moments a note has reached, in order, for the detail's timeline. */
export function stampLines(note: ConsignmentNote): StampLine[] {
	const lines: Array<StampLine | null> = [
		{ key: 'created', label: 'Created', at: note.created_at },
		note.dispatched_at ? { key: 'dispatched', label: 'Dispatched', at: note.dispatched_at } : null,
		note.in_transit_at ? { key: 'in_transit', label: 'In transit', at: note.in_transit_at } : null,
		note.delivered_at ? { key: 'delivered', label: 'Delivered', at: note.delivered_at } : null,
		note.failed_at ? { key: 'failed', label: 'Failed', at: note.failed_at } : null
	];
	return lines.filter((l): l is StampLine => l !== null);
}

/** Weight as people read it: grams under a kilo, else kilograms to two places. */
export function formatWeight(grams: number): string {
	return grams < 1000 ? `${grams} g` : `${(grams / 1000).toFixed(2).replace(/\.?0+$/, '')} kg`;
}
