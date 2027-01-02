/**
 * Gateway for permission-elevation requests (ADR 0055). Approve, deny and cancel answer the request
 * as GET returns it (200), or 204 (`null`) when the caller may not read it (ADR 0074); create answers
 * 201 with the request or its id, or 204.
 */
import type { RequestListParams } from '#lib/components/data/request-list-config.ts';
import { seg } from '#lib/utils/path-segment.ts';
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import {
	listPermissionRequestsResponseSchema,
	permissionRequestDtoSchema,
	createPermissionRequestResponseSchema,
	type CreatePermissionRequest,
	type CreatePermissionRequestResponse,
	type PermissionRequestDto
} from './schemas';

export type ListRole = 'requester' | 'approver';

export interface ListParams extends CursorParams, RequestListParams {
	role?: ListRole;
}

export async function listPermissionRequests(
	params: ListParams = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<PermissionRequestDto> & { meta: { sort?: string } }> {
	const { cursor, page_size, ...query } = params;
	const res = await api.get('/v1/permission-requests', listPermissionRequestsResponseSchema, {
		query: { ...query, ...cursorQuery({ cursor, page_size }) },
		signal,
		via
	});
	return { ...toPage(res, 'requests'), meta: { sort: res.sort } };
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
