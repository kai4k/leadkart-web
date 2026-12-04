/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReportingChangeDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReportingChangeDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		previous_manager_id: z.string().uuid().optional(),
		manager_id: z.string().uuid().optional(),
		changed_by: z.string().uuid().optional(),
		by_support: z.boolean(),
		reason: z.string().optional(),
		batch_id: z.string().uuid().optional(),
		changed_at: z.string().datetime({ offset: true })
	})
	.passthrough();
