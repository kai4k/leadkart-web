/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HandoverPreviewDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HandoverPreviewDto = /*#__PURE__*/ z
	.object({
		effective_manager: z.string().uuid().optional(),
		work_manager: z.string().uuid().optional(),
		direct_reports: z.number().int(),
		pending_requests_raised: z.number().int(),
		requests_waiting_on_them: z.number().int(),
		auto_candidates: z.number().int()
	})
	.passthrough();
