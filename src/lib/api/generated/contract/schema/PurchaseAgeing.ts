/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseAgeing` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseBucket } from './PurchaseBucket';

export const PurchaseAgeing = /*#__PURE__*/ z
	.object({
		not_due: PurchaseBucket,
		days_1_15: PurchaseBucket,
		days_16_30: PurchaseBucket,
		days_31_60: PurchaseBucket,
		over_60: PurchaseBucket,
		due_soon: PurchaseBucket
	})
	.passthrough();
