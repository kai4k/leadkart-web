/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `postApiv1purchasepaymentsPaymentIdallocations_Body` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseAllocation } from './PurchaseAllocation';

export const postApiv1purchasepaymentsPaymentIdallocations_Body = /*#__PURE__*/ z
	.object({ allocations: /*#__PURE__*/ z.array(PurchaseAllocation).min(1).max(100) })
	.passthrough();
