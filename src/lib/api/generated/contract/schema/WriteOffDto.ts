/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `WriteOffDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const WriteOffDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		order_id: /*#__PURE__*/ z.string().uuid(),
		invoice_id: /*#__PURE__*/ z.string().uuid(),
		number_display: /*#__PURE__*/ z.string(),
		amount_paise: /*#__PURE__*/ z.number().int(),
		reason: /*#__PURE__*/ z.string(),
		approval_request_id: /*#__PURE__*/ z.string().uuid().optional(),
		issued_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		reverses_id: /*#__PURE__*/ z.string().uuid().optional(),
		reversed_by_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
