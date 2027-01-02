import { seg } from '#lib/utils/path-segment.ts';
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import {
	temporaryPasswordSchema,
	type TemporaryPassword
} from '#lib/features/account-recovery/schemas.ts';
import {
	emailChangeRequestSchema,
	listEmailChangeRequestsSchema,
	type EmailChangeApprover,
	type EmailChangeRequest
} from '#lib/features/email-change-requests/schemas.ts';
import { omniSearch, type SearchPersonHit } from '#lib/features/search/index.ts';
import { personDtoSchema, listPersonMembershipsResponseSchema } from './schemas';
import type {
	PersonDto,
	ListPersonMembershipsResponse,
	GlobalSuspendRequest,
	ResetPasswordRequest
} from './types';

/** Go cuts the search text at 100 BYTES; cut here on a character boundary, never inside one. */
export function limitSearchBytes(q: string, max = 100): string {
	const enc = new TextEncoder();
	let out = '';
	let used = 0;
	for (const ch of q) {
		used += enc.encode(ch).length;
		if (used > max) break;
		out += ch;
	}
	return out;
}

/**
 * What a person search found. `has_partial`: Go gave up on the query after its time limit, so people may be missing.
 * `has_more`: more people matched than it returns.
 */
export type PersonSearchResult = {
	persons: SearchPersonHit[];
	has_partial: boolean;
	has_more: boolean;
};

/**
 * Persons whose email or name match `q` — `GET /v1/search?include=persons` (2-100 characters, up to 20 hits).
 * `has_partial` travels with the hits: an empty list from a search that timed out is NOT "no one matches".
 */
/** The most people one search returns. */
const PERSON_SEARCH_LIMIT = 20;

export async function searchPersons(q: string, signal?: AbortSignal): Promise<PersonSearchResult> {
	const res = await omniSearch(
		{ q: limitSearchBytes(q.trim()), include: 'persons', limit: PERSON_SEARCH_LIMIT },
		signal
	);
	return { persons: res.persons, has_partial: res.has_partial, has_more: res.persons_has_more };
}

/** Read a Person by ID — operator-scoped (platform.users.view). */
export function getPerson(personId: string, signal?: AbortSignal): Promise<PersonDto> {
	return api.get(`/v1/platform/persons/${seg(personId)}`, personDtoSchema, { signal });
}

/** List all Memberships (across tenants) for a Person — operator-scoped
 *  (platform.users.view). Returns the raw `{ memberships }` envelope. */
export function listPersonMemberships(
	personId: string,
	signal?: AbortSignal
): Promise<ListPersonMembershipsResponse> {
	return api.get(
		`/v1/platform/persons/${seg(personId)}/memberships`,
		listPersonMembershipsResponseSchema,
		{ signal }
	);
}

/** Globally suspend a Person across ALL tenants — operator-scoped
 *  (platform.users.manage). A required reason is stored for audit. Answers the person as GET
 *  returns it (ADR 0074), or `null`: 204, the caller cannot read it. */
export function globalSuspend(
	personId: string,
	req: GlobalSuspendRequest
): Promise<PersonDto | null> {
	return api.postResource(
		`/v1/platform/persons/${seg(personId)}/global-suspend`,
		req,
		personDtoSchema
	);
}

/** Lift an existing global suspension — operator-scoped (platform.users.manage). Same answer as above. */
export function liftGlobalSuspension(personId: string): Promise<PersonDto | null> {
	return api.postResource(
		`/v1/platform/persons/${seg(personId)}/lift-global-suspension`,
		{},
		personDtoSchema
	);
}

/**
 * Turn a staff member's second factor off so they can set it up again (`platform.users.manage`, a reason for audit).
 * The person as `GET` returns it, or `null` on 204.
 */
export function resetPersonMfa(personId: string, reason: string): Promise<PersonDto | null> {
	return api.postResource(
		`/v1/platform/persons/${seg(personId)}/mfa-resets`,
		{ reason },
		personDtoSchema
	);
}

/**
 * LeadKart staff change a person's sign-in email (ADR 0078, `platform.users.manage`): the person as `GET` returns it,
 * or `null` on 204 (the caller may not read it).
 */
export function changePersonEmail(personId: string, email: string): Promise<PersonDto | null> {
	return api.putResource(`/v1/platform/persons/${seg(personId)}/email`, { email }, personDtoSchema);
}

/**
 * LeadKart staff reset a person's password (ADR 0078): the temporary password, answered ONCE (Go sends
 * `Cache-Control: no-store`, the BFF keeps it so). Never replayed by the web, never logged. A login is (company, email)
 * (ADR 0079 amendment, 2026-12-09): `membershipIds` names the companies whose login gets it; none, every current one.
 */
export function resetPersonPassword(
	personId: string,
	membershipIds?: readonly string[]
): Promise<TemporaryPassword> {
	const body: ResetPasswordRequest = membershipIds ? { membership_ids: [...membershipIds] } : {};
	return api.postJson(
		`/v1/platform/persons/${seg(personId)}/password-resets`,
		body,
		temporaryPasswordSchema
	);
}

// ── LeadKart staff's queue of email-change requests (ADR 0078) ──

/**
 * LeadKart staff (`platform.users.manage`): every company's pending requests, oldest first (staff may decide any).
 * `approver` narrows the queue to the ones only staff may decide (`platform`) or the rest (`company`).
 */
export async function listStaffEmailChangeRequests(
	params: CursorParams & { approver?: EmailChangeApprover } = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<EmailChangeRequest>> {
	return toPage(
		await api.get('/v1/platform/email-change-requests', listEmailChangeRequestsSchema, {
			query: { ...cursorQuery(params), approver: params.approver },
			signal,
			via
		}),
		'requests'
	);
}

/** One request of any company, in any state (the one a staff notice links to). 404 / 400: it is not one. */
export const getStaffEmailChangeRequest = (
	id: string,
	signal?: AbortSignal
): Promise<EmailChangeRequest> =>
	api.get(`/v1/platform/email-change-requests/${seg(id)}`, emailChangeRequestSchema, { signal });

export const approveStaffEmailChange = (id: string): Promise<EmailChangeRequest | null> =>
	api.postResource(
		`/v1/platform/email-change-requests/${seg(id)}/approve`,
		{},
		emailChangeRequestSchema
	);

export const denyStaffEmailChange = (
	id: string,
	decision_reason: string
): Promise<EmailChangeRequest | null> =>
	api.postResource(
		`/v1/platform/email-change-requests/${seg(id)}/deny`,
		{ decision_reason },
		emailChangeRequestSchema
	);
