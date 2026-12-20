/**
 * Gateway for permission-elevation requests (ADR 0055). Approve, deny and cancel answer the request
 * as GET returns it (200), or 204 (`null`) when the caller may not read it (ADR 0074); create answers
 * 201 with the request or its id, or 204.
 */
import { seg } from '#lib/utils/path-segment.ts';
import { api, type LoadTransport } from '#lib/api/client.ts';
import {
	cursorQuery,
	nextPage,
	toPage,
	type CursorParams,
	type Page
} from '#lib/api/pagination.ts';
import {
	listPermissionRequestsResponseSchema,
	permissionRequestDtoSchema,
	createPermissionRequestResponseSchema,
	type CreatePermissionRequest,
	type CreatePermissionRequestResponse,
	type PermissionRequestDto
} from './schemas';

export type ListRole = 'requester' | 'approver';

/** A box's read without its page: `sort` and the filters are the approver queue's only (§5bs). */
export interface PermissionRequestListParams {
	role?: ListRole;
	sort?: string;
	/** membership ids */
	requester?: string[];
	/** business days, inclusive */
	created_from?: string;
	created_to?: string;
}

export interface ListParams extends CursorParams, PermissionRequestListParams {}

export async function listPermissionRequests(
	params: ListParams = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<PermissionRequestDto>> {
	return toPage(
		await api.get('/v1/permission-requests', listPermissionRequestsResponseSchema, {
			query: {
				role: params.role,
				sort: params.sort,
				requester: params.requester,
				created_from: params.created_from,
				created_to: params.created_to,
				...cursorQuery(params)
			},
			signal,
			via
		}),
		'requests'
	);
}

/** Pages the approver queue may span before the search gives up (100 requests a page). */
const MAX_QUEUE_PAGES = 10;

/**
 * The request as the caller's approver queue lists it, or null when it is not listed. `can_approve`
 * is present only on the queue, so this is how the detail page learns whether APPROVING is offered
 * (denying needs no scan). Stops at the first page that holds it; the paging follows the shared
 * cursor rule (`nextPage`: a cursor that repeats ends the search).
 */
export async function findInApproverQueue(
	id: string,
	signal?: AbortSignal
): Promise<PermissionRequestDto | null> {
	let cursor: string | undefined;
	const seen = new Set<string>();
	for (let i = 0; i < MAX_QUEUE_PAGES; i += 1) {
		const page = await listPermissionRequests({ role: 'approver', cursor, page_size: 100 }, signal);
		const hit = page.items.find((r) => r.id === id);
		if (hit) return hit;
		const next = nextPage(page, seen);
		if (next.cursor === undefined) return null;
		seen.add(next.cursor);
		cursor = next.cursor;
	}
	return null;
}

export function getPermissionRequest(
	id: string,
	signal?: AbortSignal
): Promise<PermissionRequestDto> {
	return api.get(`/v1/permission-requests/${seg(id)}`, permissionRequestDtoSchema, { signal });
}

/** 201 with the request (or its id when the caller cannot read it), or 204 (`null`): the caller shows no answer. */
export function createPermissionRequest(
	req: CreatePermissionRequest
): Promise<CreatePermissionRequestResponse | null> {
	return api.postResource('/v1/permission-requests', req, createPermissionRequestResponseSchema);
}

/** A decision answers the request as GET returns it (ADR 0074), or `null`: 204, the caller cannot read it. */
export function approvePermissionRequest(
	id: string,
	body: { decision_reason?: string } = {}
): Promise<PermissionRequestDto | null> {
	return api.postResource(
		`/v1/permission-requests/${seg(id)}/approve`,
		body,
		permissionRequestDtoSchema
	);
}

export function denyPermissionRequest(
	id: string,
	body: { decision_reason: string }
): Promise<PermissionRequestDto | null> {
	return api.postResource(
		`/v1/permission-requests/${seg(id)}/deny`,
		body,
		permissionRequestDtoSchema
	);
}

export function cancelPermissionRequest(id: string): Promise<PermissionRequestDto | null> {
	return api.postResource(
		`/v1/permission-requests/${seg(id)}/cancel`,
		{},
		permissionRequestDtoSchema
	);
}
