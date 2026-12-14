/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `InvoiceOrderResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const InvoiceOrderResponse = /*#__PURE__*/ z
	.object({ invoice_id: /*#__PURE__*/ z.string().uuid(), number_display: /*#__PURE__*/ z.string() })
	.passthrough();
