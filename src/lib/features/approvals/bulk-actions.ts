/** Bulk approve on the approval queue: the bar's action (`BulkActionBar`) and what the call did. */
import type { BulkAction } from '#lib/components/data/BulkActionBar.svelte';
import { Check } from '#lib/icons/index.ts';
import { codeCopy } from '#lib/api/code-copy.ts';
import { transferSummary, type TransferSummary } from '#lib/utils/transfer-summary.ts';
import type { BulkApproveResult } from './schemas';
import type { ApprovalKindPath, ApprovalsBox } from './view-models';

/** Go takes at most this many requests in one call (400 `too_many_approvals`). */
export const BULK_APPROVE_LIMIT = 50;

export function bulkApproveActions(
	view: { box: ApprovalsBox; kind: ApprovalKindPath },
	open: () => void
): BulkAction[] {
	if (view.box !== 'queue' || (view.kind !== 'discounts' && view.kind !== 'write-offs')) return [];
	return [
		{
			id: 'approve',
			label: 'Approve selected',
			shortLabel: 'Approve',
			icon: Check,
			onClick: open
		}
	];
}

/** Why one request of a bulk approve was left alone; `not_pending`'s shared sentence is about purchases. */
const bulkSkipReason = (code: string): string =>
	code === 'not_pending'
		? 'Already decided or withdrawn.'
		: (codeCopy(code) ?? 'Could not be approved.');

/** What a bulk approve did: the count, and every request it skipped with why. */
export function bulkApproveSummary(
	result: BulkApproveResult,
	nameOf: (approvalId: string) => string
): TransferSummary {
	return transferSummary(
		{ assigned: result.approved, skipped: result.skipped, remaining: 0 },
		{ one: 'request', other: 'requests' },
		(s) => s.approval_id,
		nameOf,
		{
			verb: 'approved',
			why: Object.fromEntries(result.skipped.map((s) => [s.code, bulkSkipReason(s.code)]))
		}
	);
}
