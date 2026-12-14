/**
 * Mutations for an admin's account recovery (ADR 0078), for a company's member and for LeadKart staff's person alike:
 * the owning feature hands in its own gateway calls and cache keys (`RecoveryTarget`), so the toast and the
 * one-time-secret handling are written once.
 */
import { createResourceMutation } from '#lib/api/mutations.ts';
import type { RecoveryTarget } from './types';

/** Change the sign-in email: the answer is the account, written into its detail (re-read on a 204). */
export function changeEmailMutation<Account>(target: RecoveryTarget<Account>) {
	return createResourceMutation({
		fn: ({ id, email }: { id: string; email: string }) => target.change(id, email),
		writes: ({ id }, account) => [[target.detail(id), account]],
		invalidate: () => target.lists(),
		successToast: 'Email changed',
		inlineErrors: true
	});
}

/**
 * Reset the password: the answer is a one-time temporary password, not a resource. Nothing is written to the cache, no
 * toast says it, and the answer is kept for no time once the dialog lets go (`gcTime: 0`).
 */
export function resetPasswordMutation<Account>(target: Pick<RecoveryTarget<Account>, 'reset'>) {
	return createResourceMutation({
		fn: ({ id, membershipIds }: { id: string; membershipIds?: readonly string[] }) =>
			target.reset(id, membershipIds),
		invalidate: () => [],
		successToast: '',
		inlineErrors: true,
		gcTime: 0
	});
}
