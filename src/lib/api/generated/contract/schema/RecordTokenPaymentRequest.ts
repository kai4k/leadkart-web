/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RecordTokenPaymentRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RecordTokenPaymentRequest = /*#__PURE__*/ z
	.object({
		method: /*#__PURE__*/ z.enum(['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card_offline']),
		amount_paise: /*#__PURE__*/ z.number().int().gte(1),
		external_reference: /*#__PURE__*/ z.string().optional(),
		notes: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
