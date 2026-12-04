/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseDebitNoteRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseDebitNoteLineRequest } from './PurchaseDebitNoteLineRequest';

export const PurchaseDebitNoteRequest = /*#__PURE__*/ z
	.object({
		supplier_id: z.string().uuid(),
		bill_id: z.string().uuid().optional(),
		reason: z.enum(['expired', 'damaged', 'short', 'rate_difference']),
		lines: z.array(PurchaseDebitNoteLineRequest).min(1).max(100)
	})
	.passthrough();
