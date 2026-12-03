/**
 * Orchestration for "everything of member A": Go moves at most 500 leads per call and says how many remain, so the
 * shared `transferAll` repeats until none do. No DOM, no cache.
 */
import { transferAll } from '#lib/api/bulk-transfer.ts';
import * as api from './api';
import type { BulkAssignResult } from './schemas';

type AllOf = {
	from_assignee_membership_id: string;
	to_assignee_membership_id: string;
	reason: string;
};

/** Reassigns every lead of `from` to `to`, batch by batch (see `transferAll` for when it stops). */
export function bulkAssignAll(req: AllOf): Promise<BulkAssignResult> {
	return transferAll(() => api.bulkAssign(req));
}

type WholeBook = {
	from_batch_id: string;
	to_assignee_membership_id: string;
	reason: string;
};

/**
 * "Assign the whole book" (ADR 0077): every lead one handover moved goes to `to`, batch by batch. The leads the
 * target already holds are not left to do, so Go's `remaining` reaches zero and the loop ends.
 */
export function bulkAssignBook(req: WholeBook): Promise<BulkAssignResult> {
	return transferAll(() => api.bulkAssign(req));
}
