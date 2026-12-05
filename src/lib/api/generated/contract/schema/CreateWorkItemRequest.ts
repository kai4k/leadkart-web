/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateWorkItemRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateWorkItemRequest = /*#__PURE__*/ z
	.object({
		type: z.enum(['manual', 'callback_reminder', 'reorder_reminder', 'follow_up', 'custom']),
		priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
		title: z.string().min(1).max(200),
		description: z.string().optional(),
		assigned_to_membership_id: z.string().uuid(),
		batch_id: z.string().uuid().optional(),
		due_at: z.string().datetime({ offset: true })
	})
	.passthrough();
