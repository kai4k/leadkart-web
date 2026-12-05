/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreatePermissionRequestRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreatePermissionRequestRequest = /*#__PURE__*/ z
	.object({
		permission: z.string(),
		duration_days: z.number().int().gte(1).lte(90).optional(),
		reason: z.string().min(10).max(1024)
	})
	.passthrough();
