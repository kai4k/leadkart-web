import { api } from '#lib/api/bff-client.ts';
import {
	recordSearchResponseSchema,
	searchResponseSchema,
	type RecordSearchResponse,
	type SearchResponse
} from './schemas';

export interface SearchParams {
	q: string;
	limit?: number;
	include?: string;
}

/** GET /v1/search — Go reads `q`, `limit` and `include` (search_http.go). */
export function omniSearch(params: SearchParams, signal?: AbortSignal): Promise<SearchResponse> {
	return api.get('/v1/search', searchResponseSchema, { query: { ...params }, signal });
}

/** GET /v1/search/records: one search over the company's records, grouped by kind (record_search.go). */
export function searchRecords(q: string, signal?: AbortSignal): Promise<RecordSearchResponse> {
	return api.get('/v1/search/records', recordSearchResponseSchema, {
		query: { q, limit: 5 },
		signal
	});
}
