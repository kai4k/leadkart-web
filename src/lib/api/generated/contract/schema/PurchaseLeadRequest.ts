/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseLeadRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseLeadRequest = /*#__PURE__*/ z
	.object({ amount_paisa: /*#__PURE__*/ z.number().int().gte(1) })
	.passthrough();
