/**
 * Pure view-model helpers for Orders' discount and write-off approval requests: DTO in, render-ready shape out.
 * A discount's value and limit are basis points (shown in percent); a write-off's are paise (shown in rupees).
 */
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import { formatBps, formatDateTime, formatMoney } from '#lib/utils/format.ts';
import { defineStatusMap } from '#lib/utils/status.ts';
import type { Approval, ApprovalState } from './schemas';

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

export interface ApprovalRowVm {
	id: string;
	/** the document and the customer: `QT-0935 · Gupta Medical` */
	title: string;
	/** who asked and what against which limit */
	sub: string;
	meta: string;
	stateLabel: string;
	stateVariant: BadgeVariant;
}

/** One row of a box. */
export function approvalRow(a: Approval): ApprovalRowVm {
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
