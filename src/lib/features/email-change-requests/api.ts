/**
 * Gateway for email-change requests (ADR 0078). A decision or a withdrawal answers the request as `GET` returns it
 * (200), or `204` (`null`) when the caller may no longer read it (ADR 0074); a create answers the request (201), its
 * id alone when the caller may not read it, or `204`. A request the caller has no say over is 404
 * `email_change_request_not_found`. LeadKart staff decide the requests whose approver is `platform` through the
 * People app (`features/operator/people`), which answers the same shapes.
 */
import { api, type CreatedId, type LoadTransport } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	emailChangeRequestSchema,
	listEmailChangeRequestsSchema,
	type EmailChangeRequest,
	type EmailChangeRole,
	type RequestEmailChange
} from './schemas';

/** One keyset page: the caller's own requests (newest first) or what they may decide (oldest first). */
export async function listEmailChangeRequests(
	params: { role: EmailChangeRole } & CursorParams,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<EmailChangeRequest>> {
	return toPage(
		await api.get('/v1/email-change-requests', listEmailChangeRequestsSchema, {
			query: { role: params.role, ...cursorQuery(params) },
			signal,
			via
		}),
		'requests'
	);
}

export const getEmailChangeRequest = (
	id: string,
	signal?: AbortSignal
): Promise<EmailChangeRequest> =>
	api.get(`/v1/email-change-requests/${seg(id)}`, emailChangeRequestSchema, { signal });

/** Ask for the change: the request (201), its id alone when the caller may not read it, or `null` (204). */
export const requestEmailChange = (
	req: RequestEmailChange
): Promise<EmailChangeRequest | CreatedId | null> =>
	api.createResource('/v1/email-change-requests', req, emailChangeRequestSchema);

/** Approve: the email changes at once and every session of the requester ends. */
export const approveEmailChange = (id: string): Promise<EmailChangeRequest | null> =>
	api.postResource(`/v1/email-change-requests/${seg(id)}/approve`, {}, emailChangeRequestSchema);

/** Deny, with the reason the requester reads. */
export const denyEmailChange = (
	id: string,
	decision_reason: string
): Promise<EmailChangeRequest | null> =>
	api.postResource(
		`/v1/email-change-requests/${seg(id)}/deny`,
		{ decision_reason },
		emailChangeRequestSchema
	);

/** The requester withdraws their own pending request (anyone else is 404). */
export const withdrawEmailChange = (id: string): Promise<EmailChangeRequest | null> =>
	api.postResource(`/v1/email-change-requests/${seg(id)}/cancel`, {}, emailChangeRequestSchema);
