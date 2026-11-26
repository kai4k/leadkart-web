/**
 * Gateway for the leaver handover (ADR 0076 L3-L7, section 5.2). Components never call these: they go
 * through `queries.ts`.
 */
import { api } from '#lib/api/client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import {
	bulkAssignResponseSchema,
	handoverPageSchema,
	handoverSummarySchema,
	type BulkAssignRequest,
	type BulkAssignResult,
	type HandoverLead,
	type HandoverSummary
} from './schemas';

/** One cursor page of the leads currently assigned to `assigneeId` (Go's `assignee` filter), in the caller's scope. */
export async function listLeadsOf(
	assigneeId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<HandoverLead>> {
	return toPage(
		await api.get('/v1/crm/leads', handoverPageSchema, {
			query: { assignee: assigneeId, ...cursorQuery(params) },
			signal
		}),
		'items'
	);
}

/** The handover queue: every lead whose assignee has left, within the caller's scope (`assignee_status=inactive`). */
export async function listHandoverQueue(
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<HandoverLead>> {
	return toPage(
		await api.get('/v1/crm/leads', handoverPageSchema, {
			query: { assignee_status: 'inactive', ...cursorQuery(params) },
			signal
		}),
		'items'
	);
}

export function handoverSummary(
	assigneeId: string,
	signal?: AbortSignal
): Promise<HandoverSummary> {
	return api.get('/v1/crm/leads/handover-summary', handoverSummarySchema, {
		query: { assignee: assigneeId },
		signal
	});
}

/**
 * One call moves up to 500 named leads, or one batch of "everything of member A" (`remaining` says how many are
 * left). A target that fails ADR 0076 W5 is a 422 `assignee_not_eligible` for the whole call; a lead outside the
 * caller's scope is skipped as `lead_not_found`.
 */
export function bulkAssign(req: BulkAssignRequest): Promise<BulkAssignResult> {
	return api.postJson('/v1/crm/leads/bulk-assign', req, bulkAssignResponseSchema);
}
