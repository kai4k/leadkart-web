/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseDebitNoteFailure` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PurchaseDebitNoteFailure = /*#__PURE__*/ z
	.object({
		code: /*#__PURE__*/ z.enum(['batch_not_found', 'not_quarantined', 'abandoned']),
		batch_id: /*#__PURE__*/ z.string().uuid().optional(),
		failed_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
