/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AssignUserRoleRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const AssignUserRoleRequest = /*#__PURE__*/ z
	.object({ role_id: /*#__PURE__*/ z.string().uuid() })
	.passthrough();
