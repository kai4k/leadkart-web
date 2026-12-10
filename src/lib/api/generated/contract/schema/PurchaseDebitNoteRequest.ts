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
		supplier_id: /*#__PURE__*/ z.string().uuid(),
		bill_id: /*#__PURE__*/ z.string().uuid().optional(),
		reason: /*#__PURE__*/ z.enum(['expired', 'damaged', 'short', 'rate_difference']),
		lines: /*#__PURE__*/ z.array(PurchaseDebitNoteLineRequest).min(1).max(100)
	})
	.passthrough();
