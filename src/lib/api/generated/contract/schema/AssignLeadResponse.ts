/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AssignLeadResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const AssignLeadResponse = /*#__PURE__*/ z
	.object({
		assignment_id: /*#__PURE__*/ z.string().uuid().optional(),
		assignee_membership_id: /*#__PURE__*/ z.string().uuid()
	})
	.passthrough();
