/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReminderDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReminderDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		lead_id: z.string().uuid(),
		assigned_to_membership_id: z.string().uuid(),
		responsible_membership_id: z.string().uuid().optional(),
		created_by_membership_id: z.string().uuid().optional(),
		source_call_log_id: z.string().uuid().optional(),
		type: z.enum(['callback', 'mature_lead', 'manual']),
		state: z.enum(['pending', 'sent', 'cancelled']),
		due_at: z.string().datetime({ offset: true }),
		notes: z.string().optional(),
		sent_at: z.string().datetime({ offset: true }).optional(),
		marked_sent_by_membership_id: z.string().uuid().optional(),
		cancelled_at: z.string().datetime({ offset: true }).optional(),
		cancelled_by_membership_id: z.string().uuid().optional(),
		cancel_reason: z.string().optional(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
