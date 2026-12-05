/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchasePaymentRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseAllocation } from './PurchaseAllocation';

export const PurchasePaymentRequest = /*#__PURE__*/ z
	.object({
		supplier_id: z.string().uuid(),
		amount_paise: z.number().int().gte(1),
		method: z.enum(['neft', 'rtgs', 'upi', 'cheque', 'cash']),
		reference: z.string().max(100).optional(),
		paid_on: z.string(),
		allocations: z.array(PurchaseAllocation).max(100).optional()
	})
	.passthrough();
