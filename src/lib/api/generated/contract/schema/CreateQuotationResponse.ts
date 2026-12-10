/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateQuotationResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateQuotationResponse = /*#__PURE__*/ z
	.object({ quotation_id: /*#__PURE__*/ z.string().uuid() })
	.passthrough();
