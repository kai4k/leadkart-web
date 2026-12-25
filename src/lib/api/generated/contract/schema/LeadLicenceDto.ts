/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadLicenceDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeadLicenceDto = /*#__PURE__*/ z
	.object({
		number: /*#__PURE__*/ z.string(),
		forms: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
		valid_from: /*#__PURE__*/ z.string().optional(),
		valid_to: /*#__PURE__*/ z.string().optional(),
		active: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
