/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AssignLeadRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const AssignLeadRequest = /*#__PURE__*/ z
	.object({
		assignee_membership_id: /*#__PURE__*/ z.string().uuid(),
		reason: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
