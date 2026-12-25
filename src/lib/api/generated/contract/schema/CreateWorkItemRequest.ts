/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateWorkItemRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateWorkItemRequest = /*#__PURE__*/ z
	.object({
		type: /*#__PURE__*/ z.enum(['manual', 'follow_up', 'custom']),
		priority: /*#__PURE__*/ z.enum(['low', 'medium', 'high', 'urgent']).optional(),
		title: /*#__PURE__*/ z.string().min(1).max(200),
		description: /*#__PURE__*/ z.string().optional(),
		assigned_to_membership_id: /*#__PURE__*/ z.string().uuid(),
		batch_id: /*#__PURE__*/ z.string().uuid().optional(),
		due_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		review_required: /*#__PURE__*/ z.boolean().optional(),
		reviewer_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		remind_before_minutes: /*#__PURE__*/ z
			.union([
				/*#__PURE__*/ z.literal(0),
				/*#__PURE__*/ z.literal(15),
				/*#__PURE__*/ z.literal(60),
				/*#__PURE__*/ z.literal(1440)
			])
			.optional()
	})
	.passthrough();
