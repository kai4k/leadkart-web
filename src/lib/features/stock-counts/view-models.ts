/** Pure view-model helpers for stock counts: DTO in, render-ready shape out. */
import type { StatusRow } from '#lib/components/data/status-row.ts';
import { formatDateTime } from '#lib/utils/format.ts';
import { defineStatusMap } from '#lib/utils/status-badge-map.ts';
import type { StockCount, StockCountLine } from './schemas';

export const stockCountState = defineStatusMap<StockCount['state']>({
	open: { label: 'Counting', variant: 'info' },
	submitted: { label: 'Waiting for approval', variant: 'warning' },
	posted: { label: 'Approved', variant: 'success' },
	cancelled: { label: 'Cancelled', variant: 'neutral' }
});

export function stockCountProgress(c: StockCount): string {
	const counted = `${c.counted_count} of ${c.line_count} counted`;
	return c.difference_count ? `${counted} · ${c.difference_count} differ` : counted;
}

export function stockCountRow(c: StockCount): StatusRow {
	const state = stockCountState(c.state);
	return {
		id: c.id,
		title: `Count of ${formatDateTime(c.started_at)}`,
		sub: stockCountProgress(c),
		meta: c.started_by_name,
		stateLabel: state.label,
		stateVariant: state.variant
	};
}

/** What the system holds for the line: as it stood when counted, else now. */
export const expectedPacks = (l: StockCountLine): number => l.system_qty ?? l.on_hand;

export function differenceText(l: StockCountLine): string {
	if (l.difference === undefined) return '—';
	if (l.difference === 0) return 'Matches';
	return l.difference > 0 ? `+${l.difference}` : `−${-l.difference}`;
}

/** The typed quantity Go takes (a whole number of packs, none or more), or nothing. */
export function countedOf(typed: string): number | null {
	const n = Number(typed);
	return typed.trim() !== '' && Number.isInteger(n) && n >= 0 ? n : null;
}

/** What the detail says about where the count stands, or nothing while it is being counted. */
export function stockCountNote(c: StockCount): string | null {
	switch (c.state) {
		case 'open':
			return c.return_reason ? `Sent back for a recount: ${c.return_reason}` : null;
		case 'submitted':
			return `${c.submitted_by_name || 'Someone'} sent it for approval.`;
		case 'posted':
			return `Approved by ${c.posted_by_name || 'an approver'}; the stock changed.`;
		case 'cancelled':
			return `Cancelled by ${c.cancelled_by_name || 'someone'}.`;
	}
}
