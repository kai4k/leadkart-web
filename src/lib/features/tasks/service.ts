/**
 * Orchestration for "everything of member A": Go moves at most 500 tasks per call and says how many remain, so the
 * shared `transferAll` repeats until none do. No DOM, no cache.
 */
import { transferAll } from '#lib/api/bulk-transfer.ts';
import * as api from './api';
import type { BulkReassignResult } from './schemas';

type AllOf = {
	from_assignee_membership_id: string;
	to_assignee_membership_id: string;
	reason: string;
};

/** Reassigns every open task of `from` to `to`, batch by batch (see `transferAll` for when it stops). */
export function reassignAllTasks(req: AllOf): Promise<BulkReassignResult> {
	return transferAll(() => api.bulkReassign(req));
}
