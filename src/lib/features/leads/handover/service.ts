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
