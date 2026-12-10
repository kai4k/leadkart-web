/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReassignWorkItemRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReassignWorkItemRequest = /*#__PURE__*/ z
	.object({
		new_assignee_membership_id: /*#__PURE__*/ z.string().uuid(),
		reason: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
