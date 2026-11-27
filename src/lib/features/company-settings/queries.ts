/**
 * TanStack Query hooks for the company commerce policy. A save answers the policy as GET returns it (ADR
 * 0074): the answer is written into the cache, nothing is re-read. A refused save because the version moved
 * (409) re-reads the policy, so the form shows what the other admin saved over the person's edits.
 */
import { createQuery } from '@tanstack/svelte-query';
import { ConflictError } from '#lib/api/errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api';

const companySettingsKey = [...queryRoots.companySettings, 'policy'] as const;

export function companySettingsQuery() {
	return createQuery(() => ({
		queryKey: companySettingsKey,
		queryFn: ({ signal }) => api.getCompanySettings(signal)
	}));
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
