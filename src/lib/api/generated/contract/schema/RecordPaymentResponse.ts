/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RecordPaymentResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const RecordPaymentResponse = /*#__PURE__*/ z
	.object({ payment_id: /*#__PURE__*/ z.string().uuid() })
	.passthrough();
