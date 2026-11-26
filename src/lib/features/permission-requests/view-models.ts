/**
 * Pure view-model helpers for permission requests.
 */
import { defineStatusMap } from '#lib/utils/status.ts';
import type { PermissionRequestDto, PermissionRequestState } from './schemas';

export const permissionRequestState = defineStatusMap<PermissionRequestState>({
	pending: { label: 'Pending', variant: 'warning' },
	approved: { label: 'Approved', variant: 'success' },
	denied: { label: 'Denied', variant: 'danger' },
	cancelled: { label: 'Cancelled', variant: 'neutral' }
});

/** The two boxes of the app, by the name in its path: the caller's own history, and the queue waiting on their decision. */
export const PERMISSION_REQUEST_BOXES = {
	mine: { label: 'My requests', role: 'requester' },
	queue: { label: 'Awaiting my decision', role: 'approver' }
} as const satisfies Record<string, { label: string; role: 'requester' | 'approver' }>;
export type PermissionRequestBox = keyof typeof PERMISSION_REQUEST_BOXES;

export interface PermissionRequestRowVm {
	id: string;
	permission: string;
	reason: string;
	duration: string;
	stateLabel: string;
	stateVariant: 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'brand';
}

export function permissionRequestRow(req: PermissionRequestDto): PermissionRequestRowVm {
	const state = permissionRequestState(req.state);
	return {
		id: req.id,
		permission: req.permission,
		reason: req.reason,
		duration: daysOrIndefinite(req.duration_days),
		stateLabel: state.label,
		stateVariant: state.variant
	};
}

/** Caller can cancel only their own pending requests. */
export function canCancel(req: PermissionRequestDto, callerMembershipId: string): boolean {
	return req.state === 'pending' && req.requester_membership_id === callerMembershipId;
}

/** A pending request the caller did not submit: the only kind they can have a say over. */
export function canDecide(req: PermissionRequestDto, callerMembershipId: string): boolean {
	return req.state === 'pending' && req.requester_membership_id !== callerMembershipId;
}

/**
 * The decision controls, from the server's answer and nothing else (no permission or rank logic in
 * the browser). Go returns a request's detail only to its requester or to someone who may deny it, so
 * a pending request the caller did not submit, that they can read at all, may be denied: Deny needs
 * no queue scan. Approve is the one that does: `queued` is the request as the approver queue lists
 * it (`null` = not listed, `undefined` = not known yet) and its `can_approve` says whether approving
 * it as asked would pass.
 */
export function decisionControls(
	req: PermissionRequestDto,
	callerMembershipId: string,
	queued: PermissionRequestDto | null | undefined
): { canDeny: boolean; canApprove: boolean } {
	const canDeny = canDecide(req, callerMembershipId);
	return { canDeny, canApprove: canDeny && queued?.can_approve === true };
}

export function daysOrIndefinite(durationDays: number): string {
	if (durationDays <= 0) return 'Indefinite';
	if (durationDays === 1) return '1 day';
	return `${durationDays} days`;
}
