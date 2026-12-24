/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkDispatchResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkDispatchResponse = /*#__PURE__*/ z
	.object({
		dispatched: /*#__PURE__*/ z.number().int().gte(0),
		skipped: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					consignment_note_id: /*#__PURE__*/ z.string().uuid(),
					code: /*#__PURE__*/ z.enum([
						'consignment_note_not_found',
						'invalid_status_transition',
						'dispatch_in_progress',
						'eway_bill_required',
						'invoice_pending',
						'missing_field',
						'docket_number_too_long',
						'docket_number_invalid_characters',
						'invalid_consignment_note',
						'internal_error'
					])
				})
				.passthrough()
		)
	})
	.passthrough();
