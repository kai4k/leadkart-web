/**
 * Pure rules of the Home screens: the order stones, the rep's reminder rows, the greeting's part of the day and the
 * two views. No async, no state, no imports from other features (the layout, and which Home has a world, live in
 * `home-layout.ts`).
 */
import type { MyReminderDto } from './schemas.ts';

/** The five stones of "Orders this month": Go's order states grouped by what happens to the order next. */
const ORDER_STONES: ReadonlyArray<{ id: string; states: readonly string[] }> = [
	{ id: 'quote', states: ['quotation_draft', 'quotation_approved'] },
	{ id: 'pack', states: ['token_paid', 'confirmed'] },
	{ id: 'invoice', states: ['packed'] },
	{ id: 'send', states: ['invoiced', 'dispatching'] },
	{ id: 'sent', states: ['dispatched', 'delivered', 'complete'] }
];

/** The count in each stone, in journey order (a state the stones do not know adds to none). */
export function stoneCounts(
	byState: ReadonlyArray<{ state: string; count: number }>
): Array<{ id: string; count: number }> {
	return ORDER_STONES.map(({ id, states }) => ({
		id,
		count: byState.filter((s) => states.includes(s.state)).reduce((sum, s) => sum + s.count, 0)
	}));
}

const REMINDER_KIND_LABEL: Record<MyReminderDto['type'], string> = {
	callback: 'Callback',
	mature_lead: 'Mature lead',
	manual: 'Manual'
};

/** One reminder that reminds me, shaped for its row. */
export interface MyReminderRow {
	id: string;
	leadId: string;
	kind: string;
	notes?: string;
	dueAt: string;
	overdue: boolean;
	/** The reminder is a leaver's, held for me as their manager (`responsible_membership_id`). */
	standingIn: boolean;
}

/**
 * The reminders that remind me (`?responsible=me`), overdue ones flagged, in Go's order (`due_at` ascending, the
 * soonest first): the page is never re-sorted here.
 */
export function myReminderRows(
	reminders: ReadonlyArray<MyReminderDto>,
	myMembershipId: string | undefined,
	now: Date = new Date()
): MyReminderRow[] {
	return reminders.map((r) => ({
		id: r.id,
		leadId: r.lead_id,
		kind: REMINDER_KIND_LABEL[r.type],
		notes: r.notes,
		dueAt: r.due_at,
		overdue: new Date(r.due_at).getTime() < now.getTime(),
		standingIn:
			r.responsible_membership_id === myMembershipId &&
			r.assigned_to_membership_id !== myMembershipId
	}));
}

export type DayPeriod = 'morning' | 'afternoon' | 'evening';

/** The part of the day a local hour (0-23) belongs to. */
export function dayPeriodOf(hour: number): DayPeriod {
	if (hour < 12) return 'morning';
	if (hour < 17) return 'afternoon';
	return 'evening';
}

/** The campus and the widgets are one view, the widgets alone another (which Homes offer it: `hasWorld`). */
export type HomeView = 'world' | 'widgets';
export const HOME_VIEWS: readonly HomeView[] = ['world', 'widgets'];
