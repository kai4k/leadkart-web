/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReminderDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReminderDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		lead_id: /*#__PURE__*/ z.string().uuid(),
		assigned_to_membership_id: /*#__PURE__*/ z.string().uuid(),
		responsible_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		created_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		source_call_log_id: /*#__PURE__*/ z.string().uuid().optional(),
		type: /*#__PURE__*/ z.enum(['callback', 'mature_lead', 'manual', 'first_call']),
		state: /*#__PURE__*/ z.enum(['pending', 'sent', 'cancelled']),
		due_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		notes: /*#__PURE__*/ z.string().optional(),
		sent_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		marked_sent_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		cancelled_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		cancelled_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		cancel_reason: /*#__PURE__*/ z.string().optional(),
		lead_name: /*#__PURE__*/ z.string().optional(),
		lead_phone_e164: /*#__PURE__*/ z.string().optional(),
		lead_city: /*#__PURE__*/ z.string().optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
