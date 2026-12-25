/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadContactRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeadContactRequest = /*#__PURE__*/ z
	.object({
		name: /*#__PURE__*/ z.string(),
		role: /*#__PURE__*/ z.string().optional(),
		phone_e164: /*#__PURE__*/ z.string().optional(),
		email: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
