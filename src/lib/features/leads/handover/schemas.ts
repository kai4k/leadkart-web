/**
 * Leaver handover (ADR 0076 L3-L7): a leaver's leads wait until the team lead reassigns them.
 * The lead rows are Go's `CrmLeadDto`; the bulk call and the summary are the documented section 5.2 contract.
 */
import { z } from 'zod';
import { CrmLeadDto, ListLeadsResponse } from '#lib/api/generated/index.ts';

export const handoverLeadSchema = CrmLeadDto;
export type HandoverLead = z.output<typeof handoverLeadSchema>;
export const handoverPageSchema = ListLeadsResponse;

/** Go takes at most this many leads in one `bulk-assign` transaction. */
export const MAX_BULK_ASSIGN = 500;

/**
 * `POST /v1/crm/leads/bulk-assign`: either named leads (`lead_ids`, up to 500) or "everything of member A"
 * (`from_assignee_membership_id`, optionally narrowed by `stages`), to member B with a reason.
 * TODO(g4-pin): replace with the generated `BulkAssignLeadsRequest` once the OpenAPI pin includes it.
 */
export type BulkAssignRequest = {
	to_assignee_membership_id: string;
	reason: string;
} & (
	| { lead_ids: string[]; from_assignee_membership_id?: undefined; stages?: undefined }
	| { lead_ids?: undefined; from_assignee_membership_id: string; stages?: string[] }
);

/**
 * `{ batch_id, assigned, skipped: [{ lead_id, code }], remaining }` (ADR 0076 section 5.2).
 * TODO(g4-pin): confirm field names against Go's Phase B handler (CRM) once merged.
 */
export const bulkAssignResponseSchema = z.object({
	batch_id: z.string(),
	assigned: z.number().int(),
	skipped: z.array(z.object({ lead_id: z.string(), code: z.string() })),
	remaining: z.number().int()
});
export type BulkAssignResult = z.output<typeof bulkAssignResponseSchema>;

/**
 * `GET /v1/crm/leads/handover-summary?assignee=`: counts of the member's leads by stage and their pending
 * reminders. The ADR names the content, not the JSON.
 * TODO(g4-pin): exact field names (`by_stage`, `pending_reminders`) are assumed; every part defaults, so a
 * different spelling reads as an empty summary rather than a broken page.
 */
export const handoverSummarySchema = z.object({
	by_stage: z.record(z.string(), z.number()).default({}),
	pending_reminders: z.number().default(0)
});
export type HandoverSummary = z.output<typeof handoverSummarySchema>;
