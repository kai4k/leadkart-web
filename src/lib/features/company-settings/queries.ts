/**
 * TanStack Query hooks for the company commerce policy. A save answers the policy as GET returns it (ADR
 * 0074): the answer is written into the cache, nothing is re-read. A refused save because the version moved
 * (409) re-reads the policy, so the form shows what the other admin saved over the person's edits.
 */
import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/client.ts';
import { ConflictError } from '#lib/api/errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api';
import type { BankAccountBody } from './schemas';

const companySettingsKey = [...queryRoots.companySettings, 'policy'] as const;

/** The policy read: its key and its read (the query, and the first screen a load reads). */
export const companySettingsRead = (via?: LoadTransport) => ({
	queryKey: companySettingsKey,
	queryFn: ({ signal }: { signal: AbortSignal }) => api.getCompanySettings(signal, via)
});

export function companySettingsQuery() {
	return createQuery(() => companySettingsRead());
}

const bankAccountsKey = [...queryRoots.companySettings, 'bank-accounts'] as const;

/** The company's bank accounts; `enabled` holds it back from a caller who may not read them (Go: 403). */
export function bankAccountsQuery(enabled: () => boolean = () => true) {
	return createQuery(() => ({ ...bankAccountsRead(), enabled: enabled() }));
}

/** The bank accounts read: its key and its read (the query, and the first screen a load reads). */
export const bankAccountsRead = (via?: LoadTransport) => ({
	queryKey: bankAccountsKey,
	queryFn: ({ signal }: { signal: AbortSignal }) => api.listBankAccounts(signal, via)
});

export function addBankAccountMutation() {
	return createResourceMutation({
		fn: (v: { body: BankAccountBody }) => api.addBankAccount(v.body),
		invalidate: () => [bankAccountsKey],
		successToast: 'Bank account added',
		inlineErrors: true
	});
}

export function updateBankAccountMutation() {
	return createResourceMutation({
		fn: (v: { id: string; body: BankAccountBody }) => api.updateBankAccount(v.id, v.body),
		invalidate: () => [bankAccountsKey],
		successToast: 'Bank account saved',
		inlineErrors: true
	});
}

export function setBankAccountActiveMutation() {
	return createResourceMutation({
		fn: (v: { id: string; active: boolean }) => api.setBankAccountActive(v.id, v.active),
		invalidate: () => [bankAccountsKey],
		successToast: (v) => (v.active ? 'Bank account reactivated' : 'Bank account deactivated')
	});
}

export function saveCompanySettingsMutation() {
	return createResourceMutation({
		fn: api.patchCompanySettings,
		writes: (_vars, settings) => [[companySettingsKey, settings]],
		invalidate: () => [],
		invalidateOnError: (_vars, error) =>
			error instanceof ConflictError ? [companySettingsKey] : [],
		successToast: 'Settings saved',
		inlineErrors: true
	});
}
