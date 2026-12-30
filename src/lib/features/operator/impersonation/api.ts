/**
 * Gateway layer for operator-side impersonation sessions.
 *
 * Three functions, one per backend endpoint:
 *   startImpersonation  — POST /v1/platform/impersonation/sessions
 *   endImpersonation    — DELETE /v1/platform/impersonation/sessions/{sessionId}
 *   listImpersonationSessions — GET /v1/platform/impersonation/sessions
 *
 * The BFF holds the session's scoped token (`src/lib/server/impersonation.ts`): opening a session and ending the held
 * one move the context the BFF acts in, so both answer the NEW context fingerprint (`scope_context`), which the caller
 * follows with `changeScopeContext`. Every answer is Zod-parsed at the boundary.
 */
import { seg } from '#lib/utils/path-segment.ts';
import { api } from '#lib/api/bff-client.ts';
import { scopeChangeSchema } from '#lib/api/operator-scope.ts';
import {
	createImpersonationSessionResponseSchema,
	listImpersonationSessionsResponseSchema
} from './schemas';
import type {
	CreateImpersonationSessionRequest,
	CreateImpersonationSessionResponse,
	ListImpersonationSessionsResponse
} from './types';

/** POST /v1/platform/impersonation/sessions — open an audited session; the BFF now acts as the company. */
export function startImpersonation(
	req: CreateImpersonationSessionRequest
): Promise<CreateImpersonationSessionResponse> {
	return api.postJson(
		'/v1/platform/impersonation/sessions',
		req,
		createImpersonationSessionResponseSchema
	);
}

/**
 * DELETE /v1/platform/impersonation/sessions/{sessionId} — end the held session; resolves to the NEW context
 * fingerprint (the BFF acts as the operator again).
 */
export async function endImpersonation(sessionId: string): Promise<string> {
	const path = `/v1/platform/impersonation/sessions/${seg(sessionId)}`;
	return (await api.deleteJson(path, undefined, scopeChangeSchema)).scope_context;
}

/** GET /v1/platform/impersonation/sessions — the operator's open sessions (the held one's reason and expiry). */
export function listImpersonationSessions(
	signal?: AbortSignal
): Promise<ListImpersonationSessionsResponse> {
	return api.get('/v1/platform/impersonation/sessions', listImpersonationSessionsResponseSchema, {
		signal
	});
}
