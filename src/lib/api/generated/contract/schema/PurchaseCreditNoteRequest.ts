/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseCreditNoteRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseCreditNoteRequest = /*#__PURE__*/ z
	.object({ supplier_credit_ref: /*#__PURE__*/ z.string().max(100) })
	.passthrough();
