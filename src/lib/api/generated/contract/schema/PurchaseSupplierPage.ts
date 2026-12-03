/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseSupplierPage` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseSupplierRow } from './PurchaseSupplierRow';

export const PurchaseSupplierPage = /*#__PURE__*/ z
	.object({
		items: z.array(PurchaseSupplierRow),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
