/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseChallanRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseChallanLineRequest } from './PurchaseChallanLineRequest';

export const PurchaseChallanRequest = /*#__PURE__*/ z
	.object({
		job_worker_id: z.string().uuid(),
		challan_date: z.string(),
		purpose: z.string().max(500).optional(),
		lines: z.array(PurchaseChallanLineRequest).min(1).max(100)
	})
	.passthrough();
