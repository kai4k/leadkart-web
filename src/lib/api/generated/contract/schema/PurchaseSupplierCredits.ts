/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseSupplierCredits` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseSupplierCredits = /*#__PURE__*/ z.object({
	credit_to_apply_paise: /*#__PURE__*/ z.number().int(),
	credits: /*#__PURE__*/ z.array(
		/*#__PURE__*/ z.object({
			source_kind: /*#__PURE__*/ z.enum(['payment', 'opening', 'debit_note']),
			source_id: /*#__PURE__*/ z.string().uuid(),
			number: /*#__PURE__*/ z.string(),
			date: /*#__PURE__*/ z.string(),
			available_paise: /*#__PURE__*/ z.number().int().gte(1),
			settling: /*#__PURE__*/ z.boolean()
		})
	)
});
