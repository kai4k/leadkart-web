/**
 * Pure transforms for the people lifecycle (ADR 0076 L8): a leaver who managed people. No async, no DOM.
 */
import type { UserDto, TransferReportsResult } from './types';
import type { MemberName, ReportingChange } from './schemas';
import { attributedTo } from '#lib/utils/attribution.ts';
import { displayName } from '#lib/utils/person-name.ts';
import { transferSummary, type TransferSummary } from '#lib/utils/transfer-summary.ts';

/** The ids in Go's `manager=left` answer, built once so a row's flag is a lookup, not a scan. */
export function stuckIdsOf(stuck: ReadonlyArray<UserDto>): Set<string> {
	return new Set(stuck.map((u) => u.membership_id));
}

/** L8's flag: the member is in Go's `manager=left` answer ("reports to a manager who has left"). */
export function reportsToLeaverIn(user: UserDto, stuckIds: ReadonlySet<string>): boolean {
	return stuckIds.has(user.membership_id);
}

/** A person's name from `GET /users/names`; a member who has left reads "(left)", an unknown id never shows raw. */
export function attributionName(
	names: ReadonlyMap<string, MemberName>,
	membershipId: string | undefined
): string {
	if (!membershipId) return 'Unknown member';
	const n = names.get(membershipId);
	if (!n) return 'Unknown member';
	return n.status === 'left' ? `${n.display_name} (left)` : n.display_name;
}

/**
 * Every member as a pick-list row: a member who has left reads "(left)", a switched-off one "· Inactive" (as the
 * assignee picker says it). The "who did it" filter of an audit trail, the manager and transfer pickers.
 */
export function memberFilterOptions(
	roster: ReadonlyArray<UserDto>
): Array<{ value: string; label: string }> {
	return roster.map((u) => ({
		value: u.membership_id,
		label: memberLabel(u)
	}));
}

function memberLabel(u: UserDto): string {
	if (u.status === 'left') return `${displayName(u)} (left)`;
	return u.status === 'inactive' ? `${displayName(u)} · Inactive` : displayName(u);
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
	return changes.map((c) => historyEntry(c, names));
}

/** One reporting-line change as a line of text. */
export function historyEntry(
	c: ReportingChange,
	names: ReadonlyMap<string, MemberName>
): HistoryEntry {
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
		by: attributedTo({ bySupport: c.by_support, membershipId: c.changed_by }, (id) =>
			attributionName(names, id)
		),
		reason: c.reason || undefined,
		batch: Boolean(c.batch_id),
		changedAt: c.changed_at
	};
}

/**
 * Who a leaver's reports may move under: any member still with the company (active or switched off) but the leaver
 * (Go decides each report; only a member who has left is refused). A predicate over the directory search's hits (the
 * transfer picker's `keep`), never over a whole roster.
 */
export function isTransferTarget(leaver: UserDto): (member: UserDto) => boolean {
	return (u) => u.membership_id !== leaver.membership_id && u.status !== 'left';
}

/** Why a report stayed where it was, by Go's `skipped[].code`. */
const REPORTS_WORDING = {
	verb: 'moved',
	why: {
		manager_not_eligible: 'The new manager is not more senior than this member.',
		insufficient_rank: 'You do not outrank this member, so you cannot change their manager.',
		forbidden: "You don't have permission to change this member's manager."
	},
	fallbackWhy: 'This member could not be moved.'
} as const;

/**
 * What a reports transfer did, for the toast and the dialog: the ONE shared `transferSummary` with the reports'
 * wording. Skipped reports are named from the roster (a Map built once, not a scan per entry).
 */
export function reportsTransferSummary(
	result: TransferReportsResult,
	roster: ReadonlyArray<UserDto>
): TransferSummary {
	const byId = new Map(roster.map((u) => [u.membership_id, u]));
	return transferSummary(
		{ assigned: result.moved.length, skipped: result.skipped, remaining: 0 },
		{ one: 'report', other: 'reports' },
		(s) => s.user_id,
		(id) => {
			const member = byId.get(id);
			return member ? displayName(member) : id;
		},
		REPORTS_WORDING
	);
}
