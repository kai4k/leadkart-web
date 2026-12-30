/**
 * Gateway for Go's audit-event reads (ADR 0027: the outbox doubles as the audit log; ADR 0038: keyset
 * pages). Go has two: the caller's own feed and a tenant's feed. There is no per-person feed yet, so
 * nothing here asks for one. Typed calls through `api.get`, parsed with the generated schema.
 */
import { api, type LoadTransport, type QueryParams } from '#lib/api/bff-client.ts';
import { cursorQuery } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	auditEventsResponseSchema,
	toActivity,
	type ActivityListResponse,
	type AuditEventsResponse
} from './schemas';
import type { ActivityParams } from './types';

export type { ActivityParams };

/** The page window (`cursor`, `page_size`) of a feed read. */
function windowQuery(params: ActivityParams | undefined): QueryParams {
	return cursorQuery({
		cursor: params?.cursor ?? undefined,
		page_size: params?.pageSize
	});
}

/** Go's page (`events`, `has_more`, `next_cursor`) as the timeline reads it. */
function toActivityPage(page: AuditEventsResponse): ActivityListResponse {
	return {
		items: page.events.map(toActivity),
		next_cursor: page.has_more ? (page.next_cursor ?? null) : null
	};
}

/** GET /v1/tenants/{tenantId}/audit/events: a tenant's audit feed (identity.tenants.view_audit in that tenant). */
export async function listTenantActivity(
	tenantId: string,
	params?: ActivityParams,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<ActivityListResponse> {
	const page = await api.get(
		`/v1/tenants/${seg(tenantId)}/audit/events`,
		auditEventsResponseSchema,
		{
			query: {
				...windowQuery(params),
				actor: params?.actor,
				module: params?.module,
				record_id: params?.record_id,
				from: params?.from,
				to: params?.to
			},
			signal,
			via
		}
	);
	return toActivityPage(page);
}

/** GET /v1/auth/me/activity: the caller's own audit feed. */
export async function listMyActivity(
	params?: ActivityParams,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<ActivityListResponse> {
	const page = await api.get('/v1/auth/me/activity', auditEventsResponseSchema, {
		query: windowQuery(params),
		signal,
		via
	});
	return toActivityPage(page);
}
