/**
 * The follow-ups worklist's view-models (W3 lists 4, Task 4): the reminders due across the leads a person may see,
 * as rows, and the list's params from its filters (one pure mapping, read by the list and by the first screen).
 */
import { formatDateTime, relativeTime } from '#lib/utils/format.ts';
import { REMINDER_TYPES, reminderTypeLabel } from '#lib/utils/reminder-type.ts';
import type { ReminderDto, ReminderListParams } from '../schemas';

/** The business-day buckets Go knows (`due`), in the order a worklist reads them. */
export const DUE_BUCKETS = ['overdue', 'today', 'upcoming'] as const;
export type DueBucket = (typeof DUE_BUCKETS)[number];
export const DUE_LABEL: Readonly<Record<DueBucket, string>> = {
	overdue: 'Overdue',
	today: 'Today',
	upcoming: 'Upcoming'
};

const isBucket = (v: string | undefined): v is DueBucket =>
	v !== undefined && (DUE_BUCKETS as readonly string[]).includes(v);

export interface FollowUpRowVm {
	id: string;
	leadId: string;
	/** the lead's name; "Lead" when the caller may not see it */
	leadName: string;
	city: string;
	/** the lead's number, for the call and chat links */
	phone: string | undefined;
	/** "in 2 hours", "3 days ago" */
	dueLabel: string;
	/** the exact time, for the tooltip and the screen reader */
	dueExact: string;
	dueAt: string;
	/** past its time and still pending: the only red of the row */
	overdue: boolean;
	typeLabel: string;
	notes: string | undefined;
	/** who the reminder reminds */
	ownerName: string;
}

export function followUpRow(
	r: ReminderDto,
	nameOf: (membershipId: string) => string,
	now: Date = new Date()
): FollowUpRowVm {
	return {
		id: r.id,
		leadId: r.lead_id,
		leadName: r.lead_name || 'Lead',
		city: r.lead_city ?? '',
		phone: r.lead_phone_e164 || undefined,
		dueLabel: relativeTime(r.due_at, now),
		dueExact: formatDateTime(r.due_at),
		dueAt: r.due_at,
		overdue: r.state === 'pending' && new Date(r.due_at).getTime() < now.getTime(),
		typeLabel: reminderTypeLabel(r.type),
		notes: r.notes || undefined,
		ownerName: nameOf(r.assigned_to_membership_id)
	};
}

/** What the URL holds for the follow-ups list: the bucket, a date range (Go's `due_from` / `due_to`) and the types. */
export type FollowUpUrlFilters = {
	due?: string;
	due_range_from?: string;
	due_range_to?: string;
	type?: string[];
};

/**
 * The owner filter a hand-over from Home starts with: "my own" is the caller, read from the page state (Home's card lists the
 * reminders that remind the caller; its View all opens the same set, not the whole team's).
 */
export function presetOwners(
	state: Pick<App.PageState, 'followUpsOwner'>,
	membershipId: string | undefined
): string[] | undefined {
	return state.followUpsOwner === 'me' && membershipId ? [membershipId] : undefined;
}

/** What the page holds and the URL never does: the members a reminder reminds, the typed phone or name. */
export interface FollowUpPageFilters {
	owner?: string[];
	team?: string;
	phone?: string;
	name?: string;
}

/**
 * Go's `GET /crm/reminders` params. `mine`: the caller reads no team's leads, so the list is the reminders that
 * remind them (`responsible=me`, a leaver's they hold included), unless they chose whose they want.
 */
export function followUpListParams(
	filters: FollowUpUrlFilters,
	page: FollowUpPageFilters,
	sort: string,
	{ mine }: { mine: boolean }
): ReminderListParams {
	const types = (filters.type ?? []).filter((t): t is (typeof REMINDER_TYPES)[number] =>
		(REMINDER_TYPES as readonly string[]).includes(t)
	);
	const chosenOwners = (page.owner?.length ?? 0) > 0 || Boolean(page.team);
	return {
		due: isBucket(filters.due) ? filters.due : undefined,
		due_from: filters.due_range_from,
		due_to: filters.due_range_to,
		type: types.length > 0 ? types : undefined,
		owner: page.owner?.length ? page.owner : undefined,
		team: page.team,
		phone: page.phone,
		name: page.name,
		responsible: mine && !chosenOwners ? 'me' : undefined,
		sort
	};
}
