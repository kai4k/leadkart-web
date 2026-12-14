/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetRoleParentRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SetRoleParentRequest = /*#__PURE__*/ z
	.object({
		parent_role_id: /*#__PURE__*/ z.string().uuid().nullable(),
		reason: /*#__PURE__*/ z.string().min(10).max(1024).optional()
	})
	.passthrough();
