/**
 * Leaver handover (ADR 0076 L3-L7): a leaver's leads wait until the team lead reassigns them.
 * The lead rows, the bulk call and the summary are Go's generated contract, unchanged.
 */
import type { z } from 'zod';
import {
	type BulkAssignLeadsRequest,
	BulkAssignLeadsResponse,
	type CrmLeadDto,
	HandoverSummaryResponse,
	ListLeadsResponse
} from '#lib/api/generated/contract/crm.ts';

export type HandoverLead = z.output<typeof CrmLeadDto>;
export const handoverPageSchema = ListLeadsResponse;

/**
 * `POST /v1/crm/leads/bulk-assign`: either named leads (`lead_ids`, up to 500) or "everything of member A"
 * (`from_assignee_membership_id`, optionally narrowed by `stages`), or "the whole book one handover moved"
 * (`from_batch_id`, ADR 0077), to member B with a reason. Go refuses more than one (`invalid_selection`); the type
 * makes the caller choose one.
 */
type BulkAssignBody = z.input<typeof BulkAssignLeadsRequest>;
export type BulkAssignRequest = Pick<BulkAssignBody, 'to_assignee_membership_id' | 'reason'> &
	(
		| {
				lead_ids: string[];
				from_assignee_membership_id?: undefined;
				from_batch_id?: undefined;
				stages?: undefined;
		  }
		| {
				lead_ids?: undefined;
				from_assignee_membership_id: string;
				from_batch_id?: undefined;
				stages?: NonNullable<BulkAssignBody['stages']>;
		  }
		| {
				lead_ids?: undefined;
				from_assignee_membership_id?: undefined;
				from_batch_id: string;
				stages?: NonNullable<BulkAssignBody['stages']>;
		  }
	);

/** `{ batch_id, assigned, skipped: [{ lead_id, code }], remaining }` (ADR 0076 section 5.2). */
export const bulkAssignResponseSchema = BulkAssignLeadsResponse;
/** The four fields Go documents; the open-ended index signature of the generated type is not part of the contract. */
export type BulkAssignResult = Pick<
	z.output<typeof bulkAssignResponseSchema>,
	'batch_id' | 'assigned' | 'skipped' | 'remaining'
>;

/**
 * `GET /v1/crm/leads/handover-summary?assignee=`: `{ assignee_membership_id, leads_by_stage, pending_reminders }`;
 * a stage with no lead is absent.
 */
export const handoverSummarySchema = HandoverSummaryResponse;
export type HandoverSummary = z.output<typeof handoverSummarySchema>;
