/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseDebitNoteLineRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseDebitNoteLineRequest = /*#__PURE__*/ z
	.object({
		batch_id: /*#__PURE__*/ z.string().uuid().optional(),
		product_id: /*#__PURE__*/ z.string().uuid().optional(),
		bill_line_no: /*#__PURE__*/ z.number().int().gte(1).optional(),
		description: /*#__PURE__*/ z.string().max(200).optional(),
		qty: /*#__PURE__*/ z.number().int().gte(1),
		rate_paise: /*#__PURE__*/ z.number().int().gte(1).optional()
	})
	.passthrough();
