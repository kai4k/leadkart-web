/** TanStack Query hooks for saved views: every write re-reads its list's views. */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api';

const savedViewsKey = (listKey: string) => [...queryRoots.savedViews, listKey] as const;

export function savedViewsQuery(getListKey: () => string) {
	return createQuery(() => ({
		queryKey: savedViewsKey(getListKey()),
		queryFn: () => api.listSavedViews(getListKey())
	}));
}

export function savedViewMutations(getListKey: () => string) {
	const invalidate = () => [savedViewsKey(getListKey())];
	return {
		create: createResourceMutation({
			fn: api.createSavedView,
			invalidate,
			successToast: 'View saved',
			inlineErrors: true
		}),
		rename: createResourceMutation({
			fn: (v: { id: string; name: string }) => api.updateSavedView(v.id, { name: v.name }),
			invalidate,
			successToast: 'View renamed',
			inlineErrors: true
		}),
		alerts: createResourceMutation({
			fn: (v: { id: string; alerts: boolean }) => api.updateSavedView(v.id, { alerts: v.alerts }),
			invalidate,
			successToast: (_, v) => (v.alerts ? 'Alerts turned on' : 'Alerts turned off')
		}),
		remove: createResourceMutation({
			fn: api.archiveSavedView,
			invalidate,
			successToast: 'View removed'
		}),
		choose: createResourceMutation({
			fn: (viewId: string | null) => api.chooseDefaultSavedView(getListKey(), viewId),
			invalidate,
			successToast: (viewId) => (viewId ? 'Default view set' : 'Default view cleared')
		})
	};
}
