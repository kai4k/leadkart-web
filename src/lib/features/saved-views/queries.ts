/**
 * TanStack Query for saved views: one list's views (the caller's and the team's) under `['saved-views', listKey]`.
 * Every write re-reads that list (a create, rename, share, archive or a new default changes the menu).
 */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api.ts';
import type { CreateSavedView, UpdateSavedView } from './schemas.ts';

const SAVED_VIEWS_STALE_MS = 60_000;

export const savedViewKeys = {
	list: (listKey: string) => [...queryRoots.savedViews, listKey] as const
};

export function savedViewsQuery(listKey: () => string) {
	return createQuery(() => ({
		queryKey: savedViewKeys.list(listKey()),
		queryFn: ({ signal }: { signal: AbortSignal }) => api.listSavedViews(listKey(), { signal }),
		staleTime: SAVED_VIEWS_STALE_MS
	}));
}

/** The menu's writes; each re-reads the list's views. `listKey` is read when a write succeeds. */
export function createSavedViewMutations(listKey: () => string) {
	const invalidate = () => [savedViewKeys.list(listKey())];
	return {
		create: createResourceMutation({
			fn: (body: CreateSavedView) => api.createSavedView(body),
			invalidate,
			successToast: 'View saved'
		}),
		update: createResourceMutation({
			fn: (vars: { id: string; body: UpdateSavedView }) => api.updateSavedView(vars.id, vars.body),
			invalidate,
			successToast: 'View updated'
		}),
		archive: createResourceMutation({
			fn: (id: string) => api.archiveSavedView(id),
			invalidate,
			successToast: 'View archived'
		}),
		makeDefault: createResourceMutation({
			fn: (viewId: string | null) => api.chooseDefaultSavedView(listKey(), viewId),
			invalidate,
			successToast: ''
		})
	};
}
