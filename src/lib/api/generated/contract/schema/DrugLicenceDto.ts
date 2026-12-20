/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DrugLicenceDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const DrugLicenceDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		forms: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
		number: /*#__PURE__*/ z.string(),
		issuing_state_code: /*#__PURE__*/ z.string(),
		valid_from: /*#__PURE__*/ z.string(),
		valid_to: /*#__PURE__*/ z.string().optional(),
		active: /*#__PURE__*/ z.boolean(),
		status: /*#__PURE__*/ z.enum(['active', 'expired', 'inactive']),
		version: /*#__PURE__*/ z.number().int().gte(1)
	})
	.passthrough();
