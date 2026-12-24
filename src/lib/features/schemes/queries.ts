/** TanStack Query hooks for schemes; they are the orders module's records (`queryRoots.orders`). */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type {
	CreateSchemeRequest,
	ListSchemesParams,
	SchemeRow,
	UpdateSchemeRequest
} from './schemas';

const root = queryRoots.orders;

const schemeKeys = {
	lists: () => [...root, 'scheme-list'] as const,
	list: (p: ListSchemesParams) => [...schemeKeys.lists(), p] as const,
	schemes: () => [...root, 'scheme'] as const,
	scheme: (id: string) => [...schemeKeys.schemes(), id] as const
};

export function schemesList(getParams: () => ListSchemesParams): InfiniteList<SchemeRow> {
	return createInfiniteList<SchemeRow>({
		read: () => {
			const params = getParams();
			return {
				queryKey: schemeKeys.list(params),
				queryFn: ({ cursor, signal }) => api.listSchemes({ ...params, cursor }, signal)
			};
		}
	});
}

export function schemeQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: schemeKeys.scheme(getId()),
		queryFn: ({ signal }) => api.getScheme(getId(), signal),
		enabled: Boolean(getId())
	}));
}

export const createSchemeMutation = () =>
	createResourceMutation({
		fn: (req: CreateSchemeRequest) => api.createScheme(req),
		invalidate: () => [schemeKeys.lists()],
		successToast: 'Scheme created',
		inlineErrors: true
	});

export const updateSchemeMutation = () =>
	createResourceMutation({
		fn: ({ id, req }: { id: string; req: UpdateSchemeRequest }) => api.updateScheme(id, req),
		writes: ({ id }, res) => [[schemeKeys.scheme(id), res]],
		invalidate: () => [schemeKeys.lists()],
		// a 409 means someone else changed it: read it again, so the next save carries its version
		invalidateOnError: ({ id }) => [schemeKeys.scheme(id)],
		successToast: 'Scheme saved',
		inlineErrors: true
	});

export const setSchemeActiveMutation = () =>
	createResourceMutation({
		fn: ({ id, active }: { id: string; active: boolean }) => api.setSchemeActive(id, active),
		writes: ({ id }, res) => [[schemeKeys.scheme(id), res]],
		invalidate: () => [schemeKeys.lists()],
		successToast: ({ active }) => (active ? 'Scheme activated' : 'Scheme deactivated')
	});
