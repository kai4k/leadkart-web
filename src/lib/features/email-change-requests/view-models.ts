/**
 * Pure view-model helpers for email-change requests: DTO in, render-ready shape out.
 */
import type { StatusRow } from '#lib/components/data/status-row.ts';
import { SUPPORT_NAME } from '#lib/utils/attribution.ts';
import { formatDateTime } from '#lib/utils/format.ts';
import { defineStatusMap } from '#lib/utils/status-badge-map.ts';
import type { EmailChangeApprover, EmailChangeRequest, EmailChangeState } from './schemas';

const emailChangeState = defineStatusMap<EmailChangeState>({
	pending: { label: 'Pending', variant: 'warning' },
	approved: { label: 'Approved', variant: 'success' },
	denied: { label: 'Denied', variant: 'danger' },
	cancelled: { label: 'Cancelled', variant: 'neutral' }
});

/** Why a cancelled request ended (Go's typed `cancel_cause`): the state's label says it. */
const CANCEL_LABELS: Record<NonNullable<EmailChangeRequest['cancel_cause']>, string> = {
	withdrawn: 'Withdrawn',
	superseded: 'Replaced by a newer request',
	requester_left: 'Cancelled · requester left',
	email_changed: 'Cancelled · email changed'
};

/** The state of one request, worded: a cancelled one says why. */
export function emailChangeStateOf(req: Pick<EmailChangeRequest, 'state' | 'cancel_cause'>) {
	const state = emailChangeState(req.state);
	return req.state === 'cancelled' && req.cancel_cause
		? { ...state, label: CANCEL_LABELS[req.cancel_cause] }
		: state;
}

/** Who decides it, as the requester reads it. */
export const APPROVER_LABEL: Record<EmailChangeApprover, string> = {
	company: 'Your company admin',
	platform: SUPPORT_NAME
};

/** Who decides it, in the middle of a sentence ("waiting for a decision from …"). */
export const APPROVER_IN_SENTENCE: Record<EmailChangeApprover, string> = {
	company: 'your company admin',
	platform: SUPPORT_NAME
};

/** The two boxes of the Approvals app, by the name in its path: the caller's own, and what waits on their decision. */
export const EMAIL_CHANGE_BOXES = {
	mine: { role: 'requester' },
	queue: { role: 'approver' }
} as const;

/**
 * One row of a box: the address asked for, why, who asked (a decider's box) and when. `requester` is the name of who
 * asked: shown in a decider's box, absent in the caller's own (and in LeadKart staff's queue, where the current address
 * says who it is).
 */
export function emailChangeRow(req: EmailChangeRequest, requester?: string): StatusRow {
	const state = emailChangeStateOf(req);
	const when = formatDateTime(req.created_at);
	return {
		id: req.id,
		title: req.new_email,
		sub: req.reason,
		meta: requester ? `${requester} · ${when}` : when,
		stateLabel: state.label,
		stateVariant: state.variant
	};
}

/** What the detail says about a decided request, or nothing while it waits. */
export function emailChangeDecisionLine(req: EmailChangeRequest): string | null {
	const by = req.decided_by_staff ? SUPPORT_NAME : 'a company admin';
	switch (req.state) {
		case 'approved':
			return `Approved by ${by}. ${req.new_email} is the sign-in email now.`;
		case 'denied':
			return `Denied by ${by}: ${req.decision_reason ?? ''}`.trim();
		case 'cancelled':
			return `${CANCEL_LABELS[req.cancel_cause ?? 'withdrawn']}.`;
		default:
			return null;
	}
}
