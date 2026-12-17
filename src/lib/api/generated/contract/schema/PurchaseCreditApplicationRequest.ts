/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseCreditApplicationRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseApplicationLine } from './PurchaseApplicationLine';

export const PurchaseCreditApplicationRequest = /*#__PURE__*/ z.object({
	party_id: /*#__PURE__*/ z.string().uuid(),
	source_kind: /*#__PURE__*/ z.enum(['payment', 'opening', 'debit_note']),
	source_id: /*#__PURE__*/ z.string().uuid(),
	applied_on: /*#__PURE__*/ z.string().optional(),
	applications: /*#__PURE__*/ z.array(PurchaseApplicationLine).min(1).max(100)
});
