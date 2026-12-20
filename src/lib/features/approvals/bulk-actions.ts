/** The approval queue's bulk bar (`BulkActionBar`): approve the ticked discounts or write-offs. */
import type { BulkAction } from '#lib/components/data/BulkActionBar.svelte';
import { Check } from '#lib/icons/index.ts';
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
