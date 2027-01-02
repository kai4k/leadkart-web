/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `StockChangeDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const StockChangeDto = /*#__PURE__*/ z
	.object({
		version: /*#__PURE__*/ z.number().int(),
		id: /*#__PURE__*/ z.string().uuid(),
		state: /*#__PURE__*/ z.enum(['pending', 'approved', 'rejected', 'withdrawn']),
		type: /*#__PURE__*/ z.enum([
			'inbound',
			'outbound',
			'write_off',
			'adjustment',
			'rebatch',
			'reversal'
		]),
		direction: /*#__PURE__*/ z.enum(['up', 'down']).optional(),
		quantity: /*#__PURE__*/ z.number().int().gte(1),
		reason: /*#__PURE__*/ z.string(),
		batch: /*#__PURE__*/ z
			.object({
				id: /*#__PURE__*/ z.string().uuid(),
				number: /*#__PURE__*/ z.string(),
				expiry_date: /*#__PURE__*/ z.string()
			})
			.passthrough(),
		target_batch: /*#__PURE__*/ z
			.object({
				id: /*#__PURE__*/ z.string().uuid(),
				number: /*#__PURE__*/ z.string(),
				expiry_date: /*#__PURE__*/ z.string()
			})
			.passthrough()
			.optional(),
		product: /*#__PURE__*/ z
			.object({
				id: /*#__PURE__*/ z.string().uuid(),
				name: /*#__PURE__*/ z.string(),
				sku: /*#__PURE__*/ z.string()
			})
			.passthrough(),
		value_at_cost_paise: /*#__PURE__*/ z.number().int().optional(),
		requested_by_name: /*#__PURE__*/ z.string(),
		requested_by_me: /*#__PURE__*/ z.boolean(),
		requested_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		decided_by_name: /*#__PURE__*/ z.string().optional(),
		decided_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		decision_reason: /*#__PURE__*/ z.string().optional(),
		movement_id: /*#__PURE__*/ z.string().uuid().optional(),
		reversible: /*#__PURE__*/ z.boolean(),
		reverses_movement: /*#__PURE__*/ z
			.object({
				id: /*#__PURE__*/ z.string().uuid(),
				type: /*#__PURE__*/ z.string(),
				quantity: /*#__PURE__*/ z.number().int(),
				occurred_at: /*#__PURE__*/ z.string().datetime({ offset: true })
			})
			.passthrough()
			.optional()
	})
	.passthrough();
