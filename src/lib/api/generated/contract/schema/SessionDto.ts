/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SessionDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SessionDto = /*#__PURE__*/ z
	.object({
		family_id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		device_label: z.string(),
		created_at: z.string().datetime({ offset: true }),
		last_used_at: z.string().datetime({ offset: true }),
		is_current: z.boolean()
	})
	.passthrough();
