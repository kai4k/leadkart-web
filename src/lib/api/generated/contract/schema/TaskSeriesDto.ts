/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TaskSeriesDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { TaskRecurrenceDto } from './TaskRecurrenceDto';

export const TaskSeriesDto = /*#__PURE__*/ z
	.object({
		version: /*#__PURE__*/ z.number().int(),
		series_id: /*#__PURE__*/ z.string().uuid(),
		title: /*#__PURE__*/ z.string().min(1).max(200),
		description: /*#__PURE__*/ z.string().optional(),
		type: /*#__PURE__*/ z.enum(['manual', 'custom']),
		priority: /*#__PURE__*/ z.enum(['low', 'medium', 'high', 'urgent']),
		assigned_to_membership_id: /*#__PURE__*/ z.string().uuid(),
		review_required: /*#__PURE__*/ z.boolean(),
		reviewer_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		recurrence: TaskRecurrenceDto,
		due_minute: /*#__PURE__*/ z.number().int().gte(0).lte(1439),
		starts_on: /*#__PURE__*/ z.string(),
		ends_on: /*#__PURE__*/ z.string().optional(),
		next_on: /*#__PURE__*/ z.string(),
		active: /*#__PURE__*/ z.boolean(),
		created_by_membership_id: /*#__PURE__*/ z.string().uuid(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		paused_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		paused_by_membership_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
