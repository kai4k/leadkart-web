/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBillRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseBillChargeRequest } from './PurchaseBillChargeRequest';
import { PurchaseBillLineRequest } from './PurchaseBillLineRequest';

export const PurchaseBillRequest = /*#__PURE__*/ z
	.object({
		supplier_id: /*#__PURE__*/ z.string().uuid(),
		invoice_no: /*#__PURE__*/ z.string().max(100),
		bill_date: /*#__PURE__*/ z.string(),
		itc_eligible: /*#__PURE__*/ z.boolean().optional().default(true),
		invoice_total_paise: /*#__PURE__*/ z.number().int().gte(0),
		lines: /*#__PURE__*/ z.array(PurchaseBillLineRequest).min(1).max(200),
		charges: /*#__PURE__*/ z.array(PurchaseBillChargeRequest).max(10).optional(),
		tcs_paise: /*#__PURE__*/ z.number().int().gte(0).optional().default(0)
	})
	.passthrough();
