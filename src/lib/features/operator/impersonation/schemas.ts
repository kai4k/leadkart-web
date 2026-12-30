/**
 * Zod schemas for operator-side impersonation sessions.
 *
 * Four schemas:
 *   createImpersonationSessionRequestSchema — POST body; strict, reason ≥10, duration optional 1-240
 *   createImpersonationSessionResponseSchema — 201 body as the BFF relays it
 *   impersonationSessionDtoSchema — full DTO shape returned by GET /sessions
 *   listImpersonationSessionsResponseSchema — GET /sessions wrapper
 */
import { z } from 'zod';
import { auditReasonField } from '#lib/api/form-field-rules.ts';
import {
	CreateImpersonationSessionResponse,
	ImpersonationSessionDto,
	ListImpersonationSessionsResponse
} from '#lib/api/generated/contract/platform.ts';

export const createImpersonationSessionRequestSchema = z
	.object({
		target_tenant_id: z.string().min(1),
		reason: auditReasonField,
		duration_minutes: z.number().int().min(1).max(240).optional()
	})
	.strict();

/**
 * The 201 body as the BFF relays it: Go's answer with the token fields scrubbed (the BFF holds the scoped token, the
 * browser never sees it), plus `scope_context`, the BFF's own field: the fingerprint of the context it now acts in
 * (the session), which this tab's own change expects the layout to commit (`changeScopeContext`).
 */
export const createImpersonationSessionResponseSchema = CreateImpersonationSessionResponse.pick({
	session_id: true,
	tenant_display_name: true,
	expires_at_utc: true
}).extend({ scope_context: z.string().min(1) });

export const impersonationSessionDtoSchema = ImpersonationSessionDto;

export const listImpersonationSessionsResponseSchema = ListImpersonationSessionsResponse;
