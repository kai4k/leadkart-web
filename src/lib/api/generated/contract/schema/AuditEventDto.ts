/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AuditEventDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const AuditEventDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		action: /*#__PURE__*/ z.string(),
		actor_id: /*#__PURE__*/ z.string().uuid().optional(),
		actor_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		actor_name: /*#__PURE__*/ z.string().optional(),
		changed_by_support: /*#__PURE__*/ z.boolean().optional(),
		tenant_id: /*#__PURE__*/ z.string().uuid().optional(),
		correlation_id: /*#__PURE__*/ z.string().uuid().optional(),
		occurred_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		duration_ms: /*#__PURE__*/ z.number().int(),
		succeeded: /*#__PURE__*/ z.boolean(),
		failure_reason: /*#__PURE__*/ z.string().optional(),
		payload: /*#__PURE__*/ z.object({}).partial().passthrough().optional()
	})
	.passthrough();
