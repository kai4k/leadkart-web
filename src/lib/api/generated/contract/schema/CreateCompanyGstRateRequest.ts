/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateCompanyGstRateRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateCompanyGstRateRequest = /*#__PURE__*/ z
	.object({
		rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800), z.literal(4000)]),
		label: z.string().max(40),
		confirmed_by: z.string().max(120),
		confirmed_on: z.string(),
		reason: z.string().max(500)
	})
	.passthrough();
