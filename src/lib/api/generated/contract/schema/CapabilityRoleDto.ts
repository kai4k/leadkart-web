/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CapabilityRoleDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CapabilityRoleDto = /*#__PURE__*/ z
	.object({ id: z.string().uuid(), name: z.string(), is_super_admin: z.boolean() })
	.passthrough();
