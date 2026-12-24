/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ApplicableSchemesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ApplicableSchemesResponse = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					product_id: /*#__PURE__*/ z.string().uuid(),
					schemes: /*#__PURE__*/ z.array(
						/*#__PURE__*/ z
							.object({
								id: /*#__PURE__*/ z.string().uuid(),
								name: /*#__PURE__*/ z.string(),
								buy_quantity: /*#__PURE__*/ z.number().int(),
								free_quantity: /*#__PURE__*/ z.number().int(),
								applies_to: /*#__PURE__*/ z.enum(['all', 'customers']),
								valid_from: /*#__PURE__*/ z.string(),
								valid_to: /*#__PURE__*/ z.string().optional()
							})
							.passthrough()
					)
				})
				.passthrough()
		)
	})
	.passthrough();
