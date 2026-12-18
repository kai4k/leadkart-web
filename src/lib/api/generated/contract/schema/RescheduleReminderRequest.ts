/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RescheduleReminderRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RescheduleReminderRequest = /*#__PURE__*/ z
	.object({
		due_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		notes: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
