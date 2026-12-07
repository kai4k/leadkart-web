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

/** What one activation run did, as Go answered it. */
export interface ActivationOutcome {
	activated: number;
	skipped: readonly SkippedUserDto[];
	/** Switched-off members above what the caller may activate (Go's `not_allowed`). */
	notAllowed: number;
	/** Switched-off members the run left for later (Go's `remaining` when it stopped early; review M6). */
	remaining: number;
}

/** What leaving asks while an activation runs or its passwords are on screen (review I2). */
export const ACTIVATION_LEAVE_GUARD =
	'Members are being activated, or their temporary passwords are not saved yet. If you leave, the passwords cannot be shown again. Leave anyway?';

/** A skipped member nobody can name: never their membership id (review M5). */
const UNNAMED = 'A member';

/**
 * What the run did, as the ONE shared bulk-result summary: the count activated, each skipped member with why, how many
 * still wait when the run stopped early, and how many switched-off members are above what the caller may activate
 * (Go's `not_allowed`: an "all" run leaves them alone and names none). A skipped member is named as Go named them,
 * else as the caller already holds them (`nameOf`), else "A member".
 */
export function activationSummary(
	run: ActivationOutcome,
	nameOf: (membershipId: string) => string | undefined
): TransferSummary {
	const goNames = new Map(
		run.skipped.flatMap((s): [string, string][] => (s.name ? [[s.membership_id, s.name]] : []))
	);
	const summary = transferSummary(
		{ assigned: run.activated, skipped: [...run.skipped], remaining: run.remaining },
		{ one: 'member', other: 'members' },
		(s) => s.membership_id,
		(id) => goNames.get(id) ?? nameOf(id) ?? UNNAMED,
		{ verb: 'activated', why: SKIP_REASON, fallbackWhy: 'Not activated' }
	);
	if (run.notAllowed <= 0) return summary;
	const outside =
		run.notAllowed === 1
			? '1 switched-off member is outside what you may activate'
			: `${run.notAllowed} switched-off members are outside what you may activate`;
	return { ...summary, message: `${summary.message}, ${outside}`, variant: 'warning' };
}
