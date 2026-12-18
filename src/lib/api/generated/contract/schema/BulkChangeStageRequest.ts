/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkChangeStageRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkChangeStageRequest = /*#__PURE__*/ z
	.object({
		lead_ids: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()).min(1).max(200),
		stage: /*#__PURE__*/ z.enum([
			'new',
			'contacted',
			'interested',
			'negotiation',
			'converted',
			'lost'
		]),
		lost_reason: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
