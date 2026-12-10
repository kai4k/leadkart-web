/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseOrderRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseOrderLineRequest } from './PurchaseOrderLineRequest';

export const PurchaseOrderRequest = /*#__PURE__*/ z
	.object({
		supplier_id: /*#__PURE__*/ z.string().uuid(),
		expected_on: /*#__PURE__*/ z.string().optional(),
		notes: /*#__PURE__*/ z.string().max(1000).optional(),
		lines: /*#__PURE__*/ z.array(PurchaseOrderLineRequest).min(1).max(200)
	})
	.passthrough();
