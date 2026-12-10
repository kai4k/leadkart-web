/**
 * Gateway for Go's audit-event reads (ADR 0027: the outbox doubles as the audit log; ADR 0038: keyset
 * pages). Go has two: the caller's own feed and a tenant's feed. There is no per-person feed yet, so
 * nothing here asks for one. Typed calls through `api.get`, parsed with the generated schema.
 */
import { api, type LoadTransport, type QueryParams } from '#lib/api/client.ts';
import { cursorQuery } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	auditEventsResponseSchema,
	type ActivityListResponse,
	type AuditEventsResponse
} from './schemas';

export type ActivityParams = {
	cursor?: string | null;
	/** Go's `page_size`. */
	pageSize?: number;
	/** The company feed only: a membership id ("everything X did"; a member who left still has a trail). */
	actor?: string;
	/** The company feed only: events at or after this time (RFC 3339). */
	from?: string;
	/** The company feed only: events before this time (RFC 3339, exclusive). */
	to?: string;
};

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
		items: page.events.map((e) => ({
			id: e.id,
			event_type: e.action,
			actor_id: e.actor_id ?? null,
			actor_name: e.actor_name ?? null,
			occurred_at: e.occurred_at,
			succeeded: e.succeeded,
			failure_reason: e.failure_reason ?? null,
			trace_id: e.correlation_id ?? null,
			payload: e.payload ?? {}
		})),
		next_cursor: page.has_more ? (page.next_cursor ?? null) : null
	};
}

/** GET /v1/tenants/{tenantId}/audit/events: a tenant's audit feed (identity.tenants.view in that tenant). */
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
			query: { ...windowQuery(params), actor: params?.actor, from: params?.from, to: params?.to },
			signal,
			via
		}
	);
	return toActivityPage(page);
}

/** GET /v1/auth/me/activity: the caller's own audit feed. */
export async function listMyActivity(
	params?: ActivityParams,
	signal?: AbortSignal
): Promise<ActivityListResponse> {
	const page = await api.get('/v1/auth/me/activity', auditEventsResponseSchema, {
		query: windowQuery(params),
		signal
	});
	return toActivityPage(page);
}
