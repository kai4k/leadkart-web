/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseOrderPage` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseOrderRow } from './PurchaseOrderRow';

export const PurchaseOrderPage = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(PurchaseOrderRow),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
