/**
 * Pure transforms for the people lifecycle (ADR 0076 L8): a leaver who managed people. No async, no DOM.
 */
import type { UserDto, TransferReportsResult } from './types';
import type { MemberName, ReportingChange } from './schemas';
import { displayName } from '#lib/utils/person-name.ts';

/** The members who report directly to `user` in this roster (any status). */
export function directReportsOf(user: UserDto, roster: ReadonlyArray<UserDto>): UserDto[] {
	return roster.filter((u) => u.reports_to === user.membership_id);
}

/**
 * The members still waiting under a leaver, by that leaver: the answer of `GET /users?manager=inactive` grouped by
 * `reports_to`. Go decides who has left; the web never guesses it from a roster.
 */
export function reportsByManager(stuck: ReadonlyArray<UserDto>): Map<string, UserDto[]> {
	const out = new Map<string, UserDto[]>();
	for (const u of stuck) {
		if (!u.reports_to) continue;
		out.set(u.reports_to, [...(out.get(u.reports_to) ?? []), u]);
	}
	return out;
}

/** L8's flag: the member is in Go's `manager=inactive` answer ("reports to an inactive manager"). */
export function reportsToInactiveManagerIn(user: UserDto, stuck: ReadonlyArray<UserDto>): boolean {
	return stuck.some((u) => u.membership_id === user.membership_id);
}

/** A person's name from `GET /users/names`; a member who has left reads "(left)", an unknown id never shows raw. */
export function attributionName(
	names: ReadonlyMap<string, MemberName>,
	membershipId: string | undefined
): string {
	if (!membershipId) return 'Unknown member';
	const n = names.get(membershipId);
	if (!n) return 'Unknown member';
	return n.is_active ? n.display_name : `${n.display_name} (left)`;
}

/** Every member as a pick-list row, a member who has left read "(left)": the "who did it" filter of an audit trail. */
export function memberFilterOptions(
	roster: ReadonlyArray<UserDto>
): Array<{ value: string; label: string }> {
	return roster.map((u) => ({
		value: u.membership_id,
		label: u.status === 'inactive' ? `${displayName(u)} (left)` : displayName(u)
	}));
}

export interface HistoryEntry {
	id: string;
	summary: string;
	/** Who made the change: a member's name, or "LeadKart support" (never the operator's own name). */
	by: string;
	reason?: string;
	/** Part of a transfer (one `batch_id`), not a single move. */
	batch: boolean;
	changedAt: string;
}

/** Every id a page of history names, for one `GET /users/names` call. */
export function historyNameIds(changes: ReadonlyArray<ReportingChange>): string[] {
	return [
		...new Set(
			changes.flatMap((c) =>
				[c.previous_manager_id, c.manager_id, c.changed_by].filter((id): id is string =>
					Boolean(id)
				)
			)
		)
	];
}

/** Reporting-line changes as lines of text (newest first, as Go sends them). */
export function historyEntries(
	changes: ReadonlyArray<ReportingChange>,
	names: ReadonlyMap<string, MemberName>
): HistoryEntry[] {
	return changes.map((c) => {
		const prev = c.previous_manager_id ? attributionName(names, c.previous_manager_id) : undefined;
		const next = c.manager_id ? attributionName(names, c.manager_id) : undefined;
		const summary =
			prev && next
				? `Moved from ${prev} to ${next}`
				: next
					? `Reports to ${next}`
					: prev
						? `Manager removed (was ${prev})`
						: 'Manager cleared';
		return {
			id: c.id,
			summary,
			by: c.by_support ? 'LeadKart support' : attributionName(names, c.changed_by),
			reason: c.reason || undefined,
			batch: Boolean(c.batch_id),
			changedAt: c.changed_at
		};
	});
}

/** Who a leaver's reports may move under: any ACTIVE member but the leaver (Go decides each report). */
export function transferTargets(leaver: UserDto, roster: ReadonlyArray<UserDto>): UserDto[] {
	return roster.filter((u) => u.membership_id !== leaver.membership_id && u.status === 'active');
}

/** Why a report stayed where it was, by Go's `skipped[].code`. */
const SKIPPED_WHY: Readonly<Record<string, string>> = {
	manager_not_eligible: 'The new manager is not more senior than this member.',
	insufficient_rank: 'You do not outrank this member, so you cannot change their manager.',
	forbidden: "You don't have permission to change this member's manager."
};
const SKIPPED_FALLBACK = 'This member could not be moved.';

const reports = (n: number) => `${n} ${n === 1 ? 'report' : 'reports'}`;

export interface TransferSummary {
	message: string;
	/** A clean move is a success; anything skipped is not a clean one. */
	variant: 'success' | 'warning';
	skipped: Array<{ name: string; why: string }>;
}

/** What a transfer did, for the toast and the dialog: counts, and each skipped report by name with the reason. */
export function transferSummary(
	result: TransferReportsResult,
	roster: ReadonlyArray<UserDto>
): TransferSummary {
	const skipped = result.skipped.map((s) => {
		const member = roster.find((u) => u.membership_id === s.user_id);
		return {
			name: member ? displayName(member) : s.user_id,
			why: SKIPPED_WHY[s.code] ?? SKIPPED_FALLBACK
		};
	});
	if (skipped.length === 0)
		return { message: `${reports(result.moved.length)} moved`, variant: 'success', skipped };
	return {
		message: `${result.moved.length} ${result.moved.length === 1 ? 'report' : 'reports'} moved, ${skipped.length} could not be moved`,
		variant: 'warning',
		skipped
	};
}
