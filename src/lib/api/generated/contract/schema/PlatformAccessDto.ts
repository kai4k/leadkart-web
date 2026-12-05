/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PlatformAccessDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PlatformAccessDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		kind: z.enum(['read', 'write']),
		operator_person_id: z.string().uuid(),
		operator_name: z.string().optional(),
		tenant_id: z.string().uuid(),
		tenant_display_name: z.string().optional(),
		method: z.string(),
		route: z.string(),
		path_ids: z.record(z.string(), z.string()).optional(),
		status: z.number().int(),
		reason: z.string(),
		occurred_at: z.string().datetime({ offset: true }),
		duration_ms: z.number().int()
	})
	.passthrough();
