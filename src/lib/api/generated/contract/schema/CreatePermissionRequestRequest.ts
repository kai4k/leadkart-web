/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreatePermissionRequestRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreatePermissionRequestRequest = /*#__PURE__*/ z
	.object({
		permission: /*#__PURE__*/ z.string(),
		duration_days: /*#__PURE__*/ z.number().int().gte(1).lte(90).optional(),
		reason: /*#__PURE__*/ z.string().min(10).max(1024)
	})
	.passthrough();
