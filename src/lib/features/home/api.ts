/**
 * Gateway for the Home screens: one call per Home. Components never call it: they go through `queries.ts`.
 */
import { api } from '#lib/api/client.ts';
import { homeSummarySchema, type HomeKind, type HomeSummary } from './schemas.ts';

/**
 * `GET /v1/home/summary?kind=`: the widgets of one Home that the caller may see, inside the widest scope their
 * role grants (ADR 0076). A widget the caller may not see is absent from the answer.
 * TODO(go-contract: A-1)
 */
export function getHomeSummary(kind: HomeKind, signal?: AbortSignal): Promise<HomeSummary> {
	return api.get('/v1/home/summary', homeSummarySchema, { query: { kind }, signal });
}
