/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateSchemeRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateSchemeRequest = /*#__PURE__*/ z.object({
	name: /*#__PURE__*/ z.string(),
	product_id: /*#__PURE__*/ z.string().uuid(),
	buy_quantity: /*#__PURE__*/ z.number().int().gte(1),
	free_quantity: /*#__PURE__*/ z.number().int().gte(1),
	applies_to: /*#__PURE__*/ z.enum(['all', 'customers']),
	customer_lead_ids: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()).optional(),
	valid_from: /*#__PURE__*/ z.string(),
	valid_to: /*#__PURE__*/ z.string().optional()
});
