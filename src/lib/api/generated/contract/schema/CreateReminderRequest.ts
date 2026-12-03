/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateReminderRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateReminderRequest = /*#__PURE__*/ z
	.object({
		assigned_to_membership_id: z.string().uuid(),
		due_at: z.string().datetime({ offset: true }),
		notes: z.string().optional()
	})
	.passthrough();
