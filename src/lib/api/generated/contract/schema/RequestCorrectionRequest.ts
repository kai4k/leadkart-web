/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RequestCorrectionRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RequestCorrectionRequest = /*#__PURE__*/ z
	.object({
		membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		business_date: /*#__PURE__*/ z.string(),
		started_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		ended_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		reason: /*#__PURE__*/ z.string()
	})
	.passthrough();
