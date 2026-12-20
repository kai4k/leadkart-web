/**
 * Pure view-model helpers for permission requests.
 */
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import { defineStatusMap } from '#lib/utils/status.ts';
import type { PermissionRequestListParams } from './types';
import type { PermissionRequestDto, PermissionRequestState } from './schemas';

export const permissionRequestState = defineStatusMap<PermissionRequestState>({
	pending: { label: 'Pending', variant: 'warning' },
	approved: { label: 'Approved', variant: 'success' },
	denied: { label: 'Denied', variant: 'danger' },
	cancelled: { label: 'Cancelled', variant: 'neutral' }
});

/**
 * The state of one request, worded: a request cancelled because its requester left the company (ADR 0077;
 * Go's typed `cancel_cause`, an OpenAPI enum the generated types carry, LVR-M8) reads "Cancelled · requester left".
 */
export function permissionRequestStateOf(req: PermissionRequestDto) {
	const state = permissionRequestState(req.state);
	return req.state === 'cancelled' && req.cancel_cause === 'requester_left'
		? { ...state, label: 'Cancelled · requester left' }
		: state;
}

/** The two boxes of the app, by the name in its path: the caller's own history, and the queue waiting on their decision. */
export const PERMISSION_REQUEST_BOXES = {
	mine: { label: 'My requests', role: 'requester' },
	queue: { label: 'Awaiting my decision', role: 'approver' }
} as const satisfies Record<string, { label: string; role: 'requester' | 'approver' }>;
export type PermissionRequestBox = keyof typeof PERMISSION_REQUEST_BOXES;

export type PermissionRequestUrlFilters = { created_from?: string; created_to?: string };
export type PermissionRequestPageFilters = { requester?: string[] };

/** Go's cap on `requester` (§5bs). */
const MAX_REQUESTERS = 25;

/** A box's read, from its list state: only the approver's queue takes a sort and filters. */
export function permissionRequestListParams(
	box: PermissionRequestBox,
	url: PermissionRequestUrlFilters,
	page: PermissionRequestPageFilters | undefined,
	sort: string
): PermissionRequestListParams {
	const { role } = PERMISSION_REQUEST_BOXES[box];
	if (role === 'requester') return { role };
	return {
		role,
		sort,
		requester: page?.requester?.slice(0, MAX_REQUESTERS),
		created_from: url.created_from,
		created_to: url.created_to
	};
}

export interface PermissionRequestRowVm {
	id: string;
	/** what the permission allows */
	title: string;
	/** the permission's key */
	permission: string;
	/** why it was asked for */
	sub: string;
	/** who asked (in the approver's box) and for how long */
	meta: string;
	stateLabel: string;
	stateVariant: BadgeVariant;
}

/**
 * One row of a box. `label` is what the permission allows (the roles catalogue's line, `permissionDescription`);
 * `requester` is the name of who asked (the approver's box), absent in the caller's own box.
 */
export function permissionRequestRow(
	req: PermissionRequestDto,
	label: string,
	requester?: string
): PermissionRequestRowVm {
	const state = permissionRequestStateOf(req);
	const duration = daysOrIndefinite(req.duration_days);
	return {
		id: req.id,
		title: label,
		permission: req.permission,
		sub: req.reason,
		meta: requester ? `${requester} · ${duration}` : duration,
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
