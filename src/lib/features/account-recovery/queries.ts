/**
 * Mutations for an admin's account recovery (ADR 0078), for a company's member and for LeadKart staff's person alike:
 * the owning screen names its routes (`base`), the answer's schema and the cache keys it refreshes, so the call, the
 * toast and the one-time-secret handling are written once.
 */
import type { QueryKey } from '@tanstack/svelte-query';
import type { z } from 'zod';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { changeEmail, resetPassword } from './api';

export interface ChangeEmailTarget<S extends z.ZodType> {
	/** `/v1/users` (a company's member) or `/v1/platform/persons` (LeadKart staff's person) */
	base: string;
	/** the account as `GET` returns it: the answer of the change */
	schema: S;
	/** the entry the answer refreshes (the account's detail) */
	detail: (id: string) => QueryKey;
	/** the lists that show the address: re-read */
	lists: () => readonly QueryKey[];
}

/** Change the sign-in email: the answer is the account, written into its detail (re-read on a 204). */
export function changeEmailMutation<S extends z.ZodType>(target: ChangeEmailTarget<S>) {
	return createResourceMutation({
		fn: ({ id, email }: { id: string; email: string }) =>
			changeEmail(target.base, id, email, target.schema),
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
export function resetPasswordMutation(base: string) {
	return createResourceMutation({
		fn: (id: string) => resetPassword(base, id),
		invalidate: () => [],
		successToast: '',
		inlineErrors: true,
		gcTime: 0
	});
}
