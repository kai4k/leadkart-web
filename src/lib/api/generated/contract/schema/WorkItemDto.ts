/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `WorkItemDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const WorkItemDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		type: z.enum(['manual', 'callback_reminder', 'reorder_reminder', 'follow_up', 'custom']),
		priority: z.enum(['low', 'medium', 'high', 'urgent']),
		state: z.enum(['pending', 'in_progress', 'completed', 'overdue', 'cancelled']),
		title: z.string(),
		description: z.string().optional(),
		assigned_to_membership_id: z.string().uuid(),
		assigned_by_membership_id: z.string().uuid(),
		due_at: z.string().datetime({ offset: true }),
		completed_at: z.string().datetime({ offset: true }).optional(),
		cancelled_at: z.string().datetime({ offset: true }).optional(),
		cancellation_reason: z.string().optional(),
		batch_id: z.string().uuid().optional(),
		lead_id: z.string().uuid().optional(),
		source_module: z.string().optional(),
		source_entity_type: z.string().optional(),
		source_entity_id: z.string().optional(),
		created_at: z.string().datetime({ offset: true }),
		created_by_membership_id: z.string().uuid()
	})
	.passthrough();
