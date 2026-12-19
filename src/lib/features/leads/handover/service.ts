/**
 * Orchestration for "everything of member A": Go moves at most 500 leads per call and says how many remain, so the
 * shared `transferAll` repeats until none do. No DOM, no cache.
 */
import { transferAll } from '#lib/api/bulk-transfer.ts';
import * as api from './api';
import type { BulkAssignRequest, BulkAssignResult } from './schemas';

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

/** What one member was handed in a distribution: the leads sent, and Go's answer or why the call was refused. */
export interface DistributeShare {
	memberId: string;
	leadIds: string[];
	result?: BulkAssignResult;
	/** the sentence for a call Go refused as a whole (an ineligible member): nothing moved for this member */
	error?: string;
}

/**
 * The selection split evenly over the members in list order: contiguous runs, the first members taking one more when
 * it does not divide. A member beyond the number of leads gets none (no empty call).
 */
export function splitEvenly(
	leadIds: readonly string[],
	memberIds: readonly string[]
): Array<{ memberId: string; leadIds: string[] }> {
	if (memberIds.length === 0) return [];
	const base = Math.floor(leadIds.length / memberIds.length);
	const extra = leadIds.length % memberIds.length;
	let at = 0;
	const shares: Array<{ memberId: string; leadIds: string[] }> = [];
	memberIds.forEach((memberId, i) => {
		const size = base + (i < extra ? 1 : 0);
		if (size > 0) shares.push({ memberId, leadIds: leadIds.slice(at, at + size) });
		at += size;
	});
	return shares;
}

/**
 * "Hand out the unassigned pool": the selection is split evenly over the chosen members and each share is its own
 * `bulk-assign` write (Go has no distribution call). A share Go refuses as a whole (an ineligible member, 422) is
 * recorded with its sentence and the next member still gets theirs; nothing moved for the refused one.
 */
export async function distribute(
	leadIds: readonly string[],
	memberIds: readonly string[],
	reason: string,
	describe: (error: unknown) => string,
	assign: (req: BulkAssignRequest) => Promise<BulkAssignResult> = api.bulkAssign
): Promise<DistributeShare[]> {
	const out: DistributeShare[] = [];
	for (const share of splitEvenly(leadIds, memberIds)) {
		try {
			const result = await assign({
				to_assignee_membership_id: share.memberId,
				reason,
				lead_ids: share.leadIds
			});
			out.push({ ...share, result });
		} catch (e) {
			out.push({ ...share, error: describe(e) });
		}
	}
	return out;
}

/** The leads of a distribution that did not move: every lead of a refused share, and each one Go skipped. */
export function notMoved(shares: ReadonlyArray<DistributeShare>): string[] {
	return shares.flatMap((s) =>
		s.error !== undefined ? s.leadIds : (s.result?.skipped ?? []).map((k) => k.lead_id)
	);
}
