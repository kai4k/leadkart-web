import type { QueryKey } from '@tanstack/svelte-query';
import type { TemporaryPassword } from './schemas';

/**
 * What an owning screen hands the account-recovery actions: its own gateway's two calls (they name the Go routes: a
 * company's member under `/v1/users`, LeadKart staff's person under `/v1/platform/persons`) and the cache keys the
 * answer refreshes. The mutations, the toast and the one-time-secret handling are written once from this.
 */
export interface RecoveryTarget<Account = unknown> {
	/** change the sign-in email: the account as `GET` returns it, or `null` on 204 (the caller may not read it) */
	change: (id: string, email: string) => Promise<Account | null>;
	/**
	 * reset the password: the temporary password, answered once. A login is (company, email): a company admin resets
	 * their own company's (`membershipIds` unused); LeadKart staff name the person's companies whose login gets it.
	 */
	reset: (id: string, membershipIds?: readonly string[]) => Promise<TemporaryPassword>;
	/** the entry the answer of a change refreshes (the account's detail) */
	detail: (id: string) => QueryKey;
	/** the lists that show the address: re-read after a change */
	lists: () => readonly QueryKey[];
}
