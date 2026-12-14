/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PatchCompanyGstRateRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PatchCompanyGstRateRequest = /*#__PURE__*/ z
	.object({
		label: /*#__PURE__*/ z.string().max(40).optional(),
		confirmed_by: /*#__PURE__*/ z.string().max(120).optional(),
		confirmed_on: /*#__PURE__*/ z.string().optional(),
		active: /*#__PURE__*/ z.boolean().optional(),
		reason: /*#__PURE__*/ z.string().max(500)
	})
	.passthrough();
