/**
 * Orchestration for "everything of member A": Go moves at most 500 leads per call and says how many remain,
 * so this repeats until none do. Pure orchestration over the gateway: no DOM, no cache.
 */
import * as api from './api';
import type { BulkAssignResult } from './schemas';

/** A queue larger than this many batches (25,000 leads) stops: something is wrong, not slow. */
const MAX_BATCHES = 50;

type AllOf = {
	from_assignee_membership_id: string;
	to_assignee_membership_id: string;
	reason: string;
};

/**
 * Reassigns every lead of `from` to `to`, batch by batch. Stops when nothing remains, when a batch moves nothing
 * (a stuck queue never loops) or at the batch cap; `remaining` of the result is what is still waiting. A failure
 * (a 422, an expired session) is thrown: the batches that already ran stay done and the caller re-reads.
 */
export async function bulkAssignAll(req: AllOf): Promise<BulkAssignResult> {
	let total: BulkAssignResult = { batch_id: '', assigned: 0, skipped: [], remaining: 0 };
	for (let i = 0; i < MAX_BATCHES; i += 1) {
		const batch = await api.bulkAssign(req);
		total = {
			batch_id: batch.batch_id,
			assigned: total.assigned + batch.assigned,
			skipped: [...total.skipped, ...batch.skipped],
			remaining: batch.remaining
		};
		if (batch.remaining === 0 || batch.assigned === 0) break;
	}
	return total;
}
