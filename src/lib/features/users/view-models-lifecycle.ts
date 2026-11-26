/**
 * Pure transforms for the people lifecycle (ADR 0076 L8): a leaver who managed people. No async, no DOM.
 */
import type { UserDto, TransferReportsResult } from './types';
import { displayName } from '#lib/utils/person-name.ts';

/** The members who report directly to `user` in this roster (any status). */
export function directReportsOf(user: UserDto, roster: ReadonlyArray<UserDto>): UserDto[] {
	return roster.filter((u) => u.reports_to === user.membership_id);
}

/**
 * L8's flag: the member's manager is no longer active ("reports to an inactive manager"). Nobody is ever
 * deleted, so against a roster of ACTIVE members only (`rosterIsActiveOnly`) a manager who is not on it is inactive.
 */
export function reportsToInactiveManager(
	user: UserDto,
	roster: ReadonlyArray<UserDto>,
	rosterIsActiveOnly = false
): boolean {
	if (!user.reports_to) return false;
	const manager = roster.find((u) => u.membership_id === user.reports_to);
	return manager ? manager.status === 'inactive' : rosterIsActiveOnly;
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
