/**
 * Gateway of "Complete your data": one read. Components never call it: they go through `queries.ts`.
 */
import { api } from '#lib/api/bff-client.ts';
import { dataCompletenessSchema, type DataCompleteness } from './schemas.ts';

/**
 * `GET /v1/data-completeness`: per kind of record, how many miss a field, every field some record misses with what it
 * blocks, the company profile's own gaps and the rows the import inbox holds. Gate `home.data_completeness.view`
 * (`tenant.admin` implies it): the counts are company-wide.
 */
export function getDataCompleteness(signal?: AbortSignal): Promise<DataCompleteness> {
	return api.get('/v1/data-completeness', dataCompletenessSchema, { signal });
}
