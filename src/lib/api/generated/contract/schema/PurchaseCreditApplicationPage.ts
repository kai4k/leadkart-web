/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseCreditApplicationPage` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseCreditApplication } from './PurchaseCreditApplication';

export const PurchaseCreditApplicationPage = /*#__PURE__*/ z.object({
	items: /*#__PURE__*/ z.array(PurchaseCreditApplication),
	has_more: /*#__PURE__*/ z.boolean(),
	next_cursor: /*#__PURE__*/ z.string().optional()
});
