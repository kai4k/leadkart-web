/** Gateway for schemes (`/v1/orders/schemes`). Components never call it: they go through `queries.ts`. */
import { api } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	createSchemeResponseSchema,
	schemeDetailSchema,
	schemeListSchema,
	type CreateSchemeRequest,
	type ListSchemesParams,
	type SchemeRow,
	type UpdateSchemeRequest
} from './schemas';

export async function listSchemes(
	params: ListSchemesParams & CursorParams = {},
	signal?: AbortSignal
): Promise<Page<SchemeRow>> {
	const { cursor, page_size, ...filters } = params;
	const res = await api.get('/v1/orders/schemes', schemeListSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal
	});
	return toPage(res, 'items');
}

export const getScheme = (id: string, signal?: AbortSignal) =>
	api.get(`/v1/orders/schemes/${seg(id)}`, schemeDetailSchema, { signal });

export const createScheme = (req: CreateSchemeRequest) =>
	api.postJson('/v1/orders/schemes', req, createSchemeResponseSchema);

export const updateScheme = (id: string, req: UpdateSchemeRequest) =>
	api.patchJson(`/v1/orders/schemes/${seg(id)}`, req, schemeDetailSchema);

export const setSchemeActive = (id: string, active: boolean) =>
	active
		? api.postJson(`/v1/orders/schemes/${seg(id)}/activations`, {}, schemeDetailSchema)
		: api.postJson(`/v1/orders/schemes/${seg(id)}/deactivations`, {}, schemeDetailSchema);
