/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateCompanyGstRateRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateCompanyGstRateRequest = /*#__PURE__*/ z
	.object({
		rate_bps: /*#__PURE__*/ z.union([
			/*#__PURE__*/ z.literal(0),
			/*#__PURE__*/ z.literal(500),
			/*#__PURE__*/ z.literal(1800),
			/*#__PURE__*/ z.literal(4000)
		]),
		label: /*#__PURE__*/ z.string().max(40),
		confirmed_by: /*#__PURE__*/ z.string().max(120),
		confirmed_on: /*#__PURE__*/ z.string(),
		reason: /*#__PURE__*/ z.string().max(500)
	})
	.passthrough();
