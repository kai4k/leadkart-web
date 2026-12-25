/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateReportRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateReportRequest = /*#__PURE__*/ z
	.object({
		date: /*#__PURE__*/ z.string(),
		notes: /*#__PURE__*/ z.string().optional(),
		plan: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
