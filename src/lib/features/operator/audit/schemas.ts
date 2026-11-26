/**
 * The platform-access trail as Go writes it (leadkart-go ADR 0076 P4, `PlatformAccessDto` /
 * `ListPlatformAccessResponse`): one row per request a platform operator ran inside a company that is
 * not theirs, newest first, keyset-paginated.
 */
import { z } from 'zod';

export const platformAccessSchema = z.object({
	id: z.string(),
	/** `read` for GET/HEAD, `write` otherwise. */
	kind: z.enum(['read', 'write']),
	operator_person_id: z.string(),
	tenant_id: z.string(),
	method: z.string(),
	/** The matched route pattern (`GET /api/v1/users/{userId}`), never the raw path. */
	route: z.string(),
	path_ids: z.record(z.string(), z.string()).optional(),
	status: z.number().int(),
	/** What the operator gave on entry (`X-Tenant-Scope-Reason`). */
	reason: z.string(),
	occurred_at: z.string(),
	duration_ms: z.number()
});
export type PlatformAccessDto = z.output<typeof platformAccessSchema>;

export const listPlatformAccessResponseSchema = z.object({
	entries: z.array(platformAccessSchema),
	has_more: z.boolean(),
	next_cursor: z.string().nullish()
});
