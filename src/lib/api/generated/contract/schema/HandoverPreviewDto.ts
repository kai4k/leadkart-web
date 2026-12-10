/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HandoverPreviewDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HandoverPreviewDto = /*#__PURE__*/ z
	.object({
		effective_manager: /*#__PURE__*/ z.string().uuid().optional(),
		work_manager: /*#__PURE__*/ z.string().uuid().optional(),
		direct_reports: /*#__PURE__*/ z.number().int(),
		pending_requests_raised: /*#__PURE__*/ z.number().int(),
		requests_waiting_on_them: /*#__PURE__*/ z.number().int(),
		auto_candidates: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
