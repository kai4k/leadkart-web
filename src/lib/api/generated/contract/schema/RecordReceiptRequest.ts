/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RecordReceiptRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ApplicationLineDto } from './ApplicationLineDto';

export const RecordReceiptRequest = /*#__PURE__*/ z
	.object({
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		amount_paise: /*#__PURE__*/ z.number().int().gte(1),
		method: /*#__PURE__*/ z.enum(['upi', 'neft', 'rtgs', 'imps', 'cash', 'card_offline']),
		reference: /*#__PURE__*/ z.string().max(100).optional(),
		received_on: /*#__PURE__*/ z.string(),
		notes: /*#__PURE__*/ z.string().max(2000).optional(),
		order_id: /*#__PURE__*/ z.string().uuid().optional(),
		applications: /*#__PURE__*/ z.array(ApplicationLineDto).max(100).optional()
	})
	.passthrough();
