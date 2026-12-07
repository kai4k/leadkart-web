/**
 * Pure transforms for an activation's result (ADR 0079): its rows, its downloadable list and its wording. Every
 * activated member is named from Go's answer, never from the pages the screen loaded ("Activate all" reaches members
 * no page showed). No async, no DOM.
 */
import type { CalendarDate } from '@internationalized/date';
import { toCsv } from '#lib/utils/csv.ts';
import { transferSummary, type TransferSummary } from '#lib/utils/transfer-summary.ts';
import type { ActivatedUserDto, SkippedUserDto } from './types';

export interface ActivatedRow {
	membershipId: string;
	name: string;
	email: string;
	/** Shown once; absent when the person keeps the sign-in they have (`personExisted`). */
	temporaryPassword?: string;
	personExisted: boolean;
}

/** What the list says for a person who keeps their sign-in (Active in another company): no password was issued. */
export const KEEPS_SIGN_IN = 'Signs in with their existing password';

export function activationRows(answers: readonly ActivatedUserDto[]): ActivatedRow[] {
	return answers.map((a) => ({
		membershipId: a.membership_id,
		name: a.name,
		email: a.email,
		temporaryPassword: a.person_existed ? undefined : a.temporary_password,
		personExisted: a.person_existed
	}));
}

export function activationCsv(rows: readonly ActivatedRow[]): string {
	return toCsv(
		['Name', 'Email', 'Temporary password', 'Note'],
		rows.map((r) => [
			r.name,
			r.email,
			r.temporaryPassword ?? '',
			r.personExisted ? KEEPS_SIGN_IN : ''
		])
	);
}

export function activationFileName(today: CalendarDate): string {
	return `leadkart-activated-members-${today.toString()}.csv`;
}

export function activationTitle(count: number): string {
	if (count === 0) return 'No members activated';
	return `${count} ${count === 1 ? 'member' : 'members'} activated`;
}

/** Why Go left a named member as they were, one line per skip code. */
const SKIP_REASON: Readonly<Record<SkippedUserDto['code'], string>> = {
	not_inactive: 'Already active',
	left: 'Has left: reactivate them instead',
	not_found: 'No longer in your company',
	insufficient_rank: "You can't activate this member",
	forbidden: "You can't activate this member",
	changed: 'Changed while activating: try again'
};

/**
 * What the run did, as the ONE shared bulk-result summary: the count activated, each skipped member with why, and how
 * many switched-off members are above what the caller may activate (Go's `not_allowed`: an "all" run leaves them
 * alone and names none). A skipped member is named as the caller already holds them (`nameOf`), else by their
 * membership id.
 */
export function activationSummary(
	activated: number,
	skipped: readonly SkippedUserDto[],
	notAllowed: number,
	nameOf: (membershipId: string) => string | undefined
): TransferSummary {
	const summary = transferSummary(
		{ assigned: activated, skipped: [...skipped], remaining: 0 },
		{ one: 'member', other: 'members' },
		(s) => s.membership_id,
		(id) => nameOf(id) ?? id,
		{ verb: 'activated', why: SKIP_REASON, fallbackWhy: 'Not activated' }
	);
	if (notAllowed <= 0) return summary;
	const outside =
		notAllowed === 1
			? '1 switched-off member is outside what you may activate'
			: `${notAllowed} switched-off members are outside what you may activate`;
	return { ...summary, message: `${summary.message}, ${outside}`, variant: 'warning' };
}
