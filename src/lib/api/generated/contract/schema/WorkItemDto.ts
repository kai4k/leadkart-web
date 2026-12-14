/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `WorkItemDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const WorkItemDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		type: /*#__PURE__*/ z.enum([
			'manual',
			'callback_reminder',
			'reorder_reminder',
			'follow_up',
			'custom'
		]),
		priority: /*#__PURE__*/ z.enum(['low', 'medium', 'high', 'urgent']),
		state: /*#__PURE__*/ z.enum(['pending', 'in_progress', 'completed', 'overdue', 'cancelled']),
		title: /*#__PURE__*/ z.string(),
		description: /*#__PURE__*/ z.string().optional(),
		assigned_to_membership_id: /*#__PURE__*/ z.string().uuid(),
		assigned_by_membership_id: /*#__PURE__*/ z.string().uuid(),
		due_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		completed_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		cancelled_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		cancellation_reason: /*#__PURE__*/ z.string().optional(),
		batch_id: /*#__PURE__*/ z.string().uuid().optional(),
		lead_id: /*#__PURE__*/ z.string().uuid().optional(),
		source_module: /*#__PURE__*/ z.string().optional(),
		source_entity_type: /*#__PURE__*/ z.string().optional(),
		source_entity_id: /*#__PURE__*/ z.string().optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		created_by_membership_id: /*#__PURE__*/ z.string().uuid()
	})
	.passthrough();
