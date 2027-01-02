/** TanStack Query hooks for price lists; they are the orders module's records (`queryRoots.orders`). */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type {
	CreatePriceListRequest,
	ListPriceListsParams,
	PriceListRow,
	SetPriceListItemsRequest,
	UpdatePriceListRequest
} from './schemas';

const root = queryRoots.orders;

const priceListKeys = {
	lists: () => [...root, 'price-list-list'] as const,
	list: (p: ListPriceListsParams) => [...priceListKeys.lists(), p] as const,
	one: (id: string) => [...root, 'price-list', id] as const
};

export function priceListsList(getParams: () => ListPriceListsParams): InfiniteList<PriceListRow> {
	return createInfiniteList<PriceListRow>({
		read: () => {
			const params = getParams();
			return {
				queryKey: priceListKeys.list(params),
				queryFn: ({ cursor, signal }) => api.listPriceLists({ ...params, cursor }, signal)
			};
		}
	});
}

export function priceListQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: priceListKeys.one(getId()),
		queryFn: ({ signal }) => api.getPriceList(getId(), signal),
		enabled: Boolean(getId())
	}));
}

export const createPriceListMutation = () =>
	createResourceMutation({
		fn: (req: CreatePriceListRequest) => api.createPriceList(req),
		invalidate: () => [priceListKeys.lists()],
		successToast: 'Price list created',
		inlineErrors: true
	});

export const updatePriceListMutation = () =>
	createResourceMutation({
		fn: ({ id, req }: { id: string; req: UpdatePriceListRequest }) => api.updatePriceList(id, req),
		writes: ({ id }, res) => [[priceListKeys.one(id), res]],
		invalidate: () => [priceListKeys.lists()],
		// a 409 means someone else changed it: read it again, so the next save carries its version
		invalidateOnError: ({ id }) => [priceListKeys.one(id)],
		successToast: 'Price list saved',
		inlineErrors: true
	});

export const setPriceListItemsMutation = () =>
	createResourceMutation({
		fn: ({ id, req }: { id: string; req: SetPriceListItemsRequest }) =>
			api.setPriceListItems(id, req),
		writes: ({ id }, res) => [[priceListKeys.one(id), res]],
		invalidate: () => [priceListKeys.lists()],
		invalidateOnError: ({ id }) => [priceListKeys.one(id)],
		successToast: 'Rates saved',
		inlineErrors: true
	});

export const setPriceListActiveMutation = () =>
	createResourceMutation({
		fn: (v: { id: string; active: boolean; expected_version: number }) =>
			api.setPriceListActive(v.id, v.active, v.expected_version),
		writes: ({ id }, res) => [[priceListKeys.one(id), res]],
		invalidate: () => [priceListKeys.lists()],
		invalidateOnError: ({ id }) => [priceListKeys.one(id)],
		successToast: ({ active }) => (active ? 'Price list activated' : 'Price list withdrawn')
	});
