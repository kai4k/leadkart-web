/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AssignUserManagerRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const AssignUserManagerRequest = /*#__PURE__*/ z
	.object({
		manager_id: /*#__PURE__*/ z.string().uuid(),
		reason: /*#__PURE__*/ z.string().max(500).optional()
	})
	.passthrough();
