/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateSchemeRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UpdateSchemeRequest = /*#__PURE__*/ z.object({
	name: /*#__PURE__*/ z.string().optional(),
	valid_to: /*#__PURE__*/ z.string().optional(),
	applies_to: /*#__PURE__*/ z.enum(['all', 'customers']).optional(),
	customer_lead_ids: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()).optional(),
	expected_version: /*#__PURE__*/ z.number().int()
});
