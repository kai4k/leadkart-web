/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseDebitNoteRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { PurchaseDebitNoteLineRequest } from './PurchaseDebitNoteLineRequest';

export const PurchaseDebitNoteRequest = /*#__PURE__*/ z
	.object({
		supplier_id: /*#__PURE__*/ z.string().uuid(),
		bill_id: /*#__PURE__*/ z.string().uuid().optional(),
		reason: /*#__PURE__*/ z.enum(['expired', 'damaged', 'short', 'rate_difference']),
		note_date: /*#__PURE__*/ z.string().optional(),
		reason_text: /*#__PURE__*/ z.string().max(500).optional(),
		lines: /*#__PURE__*/ z.array(PurchaseDebitNoteLineRequest).min(1).max(100)
	})
	.passthrough();
