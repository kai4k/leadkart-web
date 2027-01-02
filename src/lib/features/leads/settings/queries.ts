/** TanStack Query read and write of the lead settings. */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api';
import type { SettingsBody } from './schemas';

const key = [...queryRoots.crmLeads, 'settings'] as const;

export const leadSettingsQuery = () =>
	createQuery(() => ({ queryKey: key, queryFn: ({ signal }) => api.getLeadSettings(signal) }));

export const setLeadSettingsMutation = () =>
	createResourceMutation({
		fn: (v: { body: SettingsBody; commandId: string }) => api.setLeadSettings(v.body, v.commandId),
		writes: (_vars, answer) => (answer ? [[key, answer]] : []),
		invalidate: () => [key],
		inlineErrors: true
	});
