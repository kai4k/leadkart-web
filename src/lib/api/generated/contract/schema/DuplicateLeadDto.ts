/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DuplicateLeadDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const DuplicateLeadDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		contact_name: /*#__PURE__*/ z.string(),
		phone_e164: /*#__PURE__*/ z.string().optional(),
		city: /*#__PURE__*/ z.string().optional(),
		gstin: /*#__PURE__*/ z.string().optional(),
		stage: /*#__PURE__*/ z.string(),
		assignee_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		reasons: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string())
	})
	.passthrough();
