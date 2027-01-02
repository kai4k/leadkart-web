/** Gateway for price lists (`/v1/orders/price-lists`). Components never call it: they go through `queries.ts`. */
import { api } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	priceListDetailSchema,
	priceListListSchema,
	type CreatePriceListRequest,
	type ListPriceListsParams,
	type PriceListRow,
	type SetPriceListItemsRequest,
	type UpdatePriceListRequest
} from './schemas';

const path = (id: string) => `/v1/orders/price-lists/${seg(id)}`;

export async function listPriceLists(
	params: ListPriceListsParams & CursorParams = {},
	signal?: AbortSignal
): Promise<Page<PriceListRow>> {
	const { cursor, page_size, ...filters } = params;
	const res = await api.get('/v1/orders/price-lists', priceListListSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal
	});
	return toPage(res, 'items');
}

export const getPriceList = (id: string, signal?: AbortSignal) =>
	api.get(path(id), priceListDetailSchema, { signal });

export const createPriceList = (req: CreatePriceListRequest) =>
	api.postJson('/v1/orders/price-lists', req, priceListDetailSchema);

export const updatePriceList = (id: string, req: UpdatePriceListRequest) =>
	api.patchJson(path(id), req, priceListDetailSchema);

export const setPriceListItems = (id: string, req: SetPriceListItemsRequest) =>
	api.putJson(`${path(id)}/items`, req, priceListDetailSchema);

export const setPriceListActive = (id: string, active: boolean, expected_version: number) =>
	api.postJson(
		`${path(id)}/${active ? 'activations' : 'withdrawals'}`,
		{ expected_version },
		priceListDetailSchema
	);
