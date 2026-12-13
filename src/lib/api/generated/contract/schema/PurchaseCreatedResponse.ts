/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseCreatedResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseCreatedResponse = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		number: /*#__PURE__*/ z.string().optional(),
		warnings: /*#__PURE__*/ z
			.array(/*#__PURE__*/ z.enum(['past_sellable_cutoff', 'cash_over_limit']))
			.optional(),
		status: /*#__PURE__*/ z.enum(['pending', 'received', 'issued']).optional()
	})
	.passthrough();
