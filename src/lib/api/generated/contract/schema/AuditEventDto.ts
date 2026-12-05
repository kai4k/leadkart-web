/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AuditEventDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const AuditEventDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		action: z.string(),
		actor_id: z.string().uuid().optional(),
		actor_membership_id: z.string().uuid().optional(),
		actor_name: z.string().optional(),
		changed_by_support: z.boolean().optional(),
		tenant_id: z.string().uuid().optional(),
		correlation_id: z.string().uuid().optional(),
		occurred_at: z.string().datetime({ offset: true }),
		duration_ms: z.number().int(),
		succeeded: z.boolean(),
		failure_reason: z.string().optional(),
		payload: z.object({}).partial().passthrough().optional()
	})
	.passthrough();
