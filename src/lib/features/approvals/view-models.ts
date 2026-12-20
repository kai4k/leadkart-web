/**
 * Pure view-model helpers for Orders' discount and write-off approval requests: DTO in, render-ready shape out.
 * A discount's value and limit are basis points (shown in percent); a write-off's are paise (shown in rupees).
 */
import type { StatusRow } from '#lib/components/data/status-row.ts';
import { formatBps, formatDateTime, formatMoney } from '#lib/utils/format.ts';
import { defineStatusMap } from '#lib/utils/status.ts';
import { codeCopy } from '#lib/api/code-copy.ts';
import { transferSummary, type TransferSummary } from '#lib/utils/transfer-summary.ts';
import type { Approval, ApprovalState, BulkApproveResult } from './schemas';

/** The app's two boxes by the name in its path (`/approvals/{queue|mine}/…`, the `requestbox` matcher). */
export type ApprovalsBox = 'queue' | 'mine';

/**
 * The kinds of the Approvals app, by the name in its path: permission requests and email changes (Identity), and
 * quotation discounts and write-offs (Orders), each with the label of its two boxes.
 */
export const APPROVAL_KINDS = {
	permissions: {
		boxLabel: { queue: 'Permissions to decide', mine: 'My permission requests' },
		emptyMine: 'Ask for a time-bound permission when you need one.'
	},
	discounts: {
		boxLabel: { queue: 'Discounts to decide', mine: 'My discount requests' },
		emptyMine: 'A quotation discount above your limit asks for approval from its quotation.'
	},
	'write-offs': {
		boxLabel: { queue: 'Write-offs to decide', mine: 'My write-off requests' },
		emptyMine: 'A write-off above your limit asks for approval from its order.'
	},
	'email-changes': {
		boxLabel: { queue: 'Email changes to decide', mine: 'My email changes' },
		emptyMine: 'Ask for a different sign-in email from Account, under Security.'
	}
} as const satisfies Record<string, { boxLabel: Record<ApprovalsBox, string>; emptyMine: string }>;
export type ApprovalKindPath = keyof typeof APPROVAL_KINDS;

/**
 * The section nav of the app: what waits on the caller first, then the caller's own. A "to decide" box of discounts
 * or write-offs shows only to a caller who may decide that kind (`mayDecide`, the approving permission): Go would
 * answer anyone else an empty box forever (APR-M10). The caller's own boxes always show.
 */
export function approvalSections(mayDecide: (kind: ApprovalKindPath) => boolean): {
	box: ApprovalsBox;
	kind: ApprovalKindPath;
	label: string;
}[] {
	const kinds = Object.keys(APPROVAL_KINDS) as ApprovalKindPath[];
	return (['queue', 'mine'] as const).flatMap((box) =>
		kinds
			.filter((kind) => box === 'mine' || kind === 'permissions' || mayDecide(kind))
			.map((kind) => ({ box, kind, label: APPROVAL_KINDS[kind].boxLabel[box] }))
	);
}

export const approvalState = defineStatusMap<ApprovalState>({
	pending: { label: 'Pending', variant: 'warning' },
	approved: { label: 'Approved', variant: 'success' },
	rejected: { label: 'Rejected', variant: 'danger' },
	withdrawn: { label: 'Withdrawn', variant: 'neutral' },
	superseded: { label: 'Superseded', variant: 'neutral' }
});

/** A value of the request as a person reads it: a discount in percent, a write-off in rupees. */
export function approvalAmount(a: Pick<Approval, 'kind'>, value: number): string {
	return a.kind === 'discount' ? formatBps(value) : formatMoney(value);
}

/** One row of a box: the title is the document and the customer (`QT-0935 · Gupta Medical`), the sub who asked and what against which limit. */
export function approvalRow(a: Approval): StatusRow {
	const state = approvalState(a.state);
	const what =
		a.kind === 'discount'
			? `${approvalAmount(a, a.value)} off, limit ${approvalAmount(a, a.limit)}`
			: `write off ${approvalAmount(a, a.value)}, limit ${approvalAmount(a, a.limit)}`;
	return {
		id: a.id,
		title: [a.ref, a.customer_name].filter(Boolean).join(' · '),
		sub: `${a.requester_name || 'Someone'}: ${what}`,
		meta: formatDateTime(a.created_at),
		stateLabel: state.label,
		stateVariant: state.variant
	};
}

/**
 * The request's value against the requester's own limit, for the meter: how far above the limit it is, as a share of
 * the value (a discount of 8% against a 5% limit fills 5/8 of the bar up to the limit, the rest is the excess).
 */
export function approvalMeter(a: Pick<Approval, 'kind' | 'value' | 'limit'>): {
	value: number;
	max: number;
	label: string;
} {
	return {
		value: a.limit,
		max: Math.max(a.value, 1),
		label: `${approvalAmount(a, a.value)} asked; the requester's limit is ${approvalAmount(a, a.limit)}`
	};
}

/** What the detail says about a decided request. */
export function decisionLine(a: Approval): string | null {
	switch (a.state) {
		case 'approved':
			return a.kind === 'write_off'
				? `Approved by ${a.decided_by_name || 'an approver'}; the write-off posted.`
				: `Approved by ${a.decided_by_name || 'an approver'} for revision ${a.revision_number ?? ''}.`.trim();
		case 'rejected':
			return `Rejected by ${a.decided_by_name || 'an approver'}: ${a.decision_reason ?? ''}`.trim();
		case 'withdrawn':
			return 'Withdrawn by the requester.';
		case 'superseded':
			return 'Superseded: the quotation was revised or closed, so this approval no longer applies.';
		default:
			return null;
	}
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
