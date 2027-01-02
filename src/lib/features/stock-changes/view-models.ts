/** Pure view-model helpers for stock change requests: DTO in, render-ready shape out. */
import type { StatusRow } from '#lib/components/data/status-row.ts';
import { formatDateTime } from '#lib/utils/format.ts';
import { defineStatusMap } from '#lib/utils/status-badge-map.ts';
import type { StockChange, StockChangeBox } from './schemas';

/** The two boxes of the Approvals app, by the name in its path. */
export const STOCK_CHANGE_BOXES = {
	mine: 'mine',
	queue: 'to_decide'
} as const satisfies Record<string, StockChangeBox>;

export const stockChangeState = defineStatusMap<StockChange['state']>({
	pending: { label: 'Pending', variant: 'warning' },
	approved: { label: 'Approved', variant: 'success' },
	rejected: { label: 'Rejected', variant: 'danger' },
	withdrawn: { label: 'Withdrawn', variant: 'neutral' }
});

const KIND: Readonly<Record<StockChange['type'], string>> = {
	inbound: 'Stock in',
	outbound: 'Stock out',
	write_off: 'Stock write-off',
	adjustment: 'Stock adjustment',
	rebatch: 'Batch correction',
	reversal: 'Reversal'
};

export const stockChangeKind = (c: Pick<StockChange, 'type'>): string => KIND[c.type];

export const stockChangeTitle = (c: StockChange): string =>
	`${stockChangeKind(c)} · ${c.product.name} ${c.batch.number}`.trim();

/** The packs asked for; an adjustment says which way the count moves. */
export function stockChangePacks(c: Pick<StockChange, 'quantity' | 'direction'>): string {
	const sign = c.direction === 'up' ? '+' : c.direction === 'down' ? '−' : '';
	return `${sign}${c.quantity} ${c.quantity === 1 ? 'pack' : 'packs'}`;
}

export function stockChangeRow(c: StockChange, box: 'queue' | 'mine'): StatusRow {
	const state = stockChangeState(c.state);
	const what = `${stockChangePacks(c)} · ${c.reason}`;
	return {
		id: c.id,
		title: stockChangeTitle(c),
		sub: box === 'queue' ? `${c.requested_by_name || 'Someone'}: ${what}` : what,
		meta: formatDateTime(c.requested_at),
		stateLabel: state.label,
		stateVariant: state.variant
	};
}

/** What the detail says about a decided request, or nothing while it waits. */
export function stockChangeDecisionLine(c: StockChange): string | null {
	const by = c.decided_by_name || 'an approver';
	switch (c.state) {
		case 'approved':
			return `Approved by ${by}; the stock changed.`;
		case 'rejected':
			return `Rejected by ${by}: ${c.decision_reason ?? ''}`.trim();
		case 'withdrawn':
			return 'Withdrawn by the requester.';
		default:
			return null;
	}
}
