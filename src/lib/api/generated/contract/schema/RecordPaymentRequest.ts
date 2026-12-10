/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RecordPaymentRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RecordPaymentRequest = /*#__PURE__*/ z
	.object({
		kind: /*#__PURE__*/ z.enum(['token', 'full', 'refund']),
		method: /*#__PURE__*/ z.enum(['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card_offline']),
		amount_paise: /*#__PURE__*/ z.number().int().gte(1),
		external_reference: /*#__PURE__*/ z.string().optional(),
		notes: /*#__PURE__*/ z.string().optional(),
		received_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
