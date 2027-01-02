/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MovementDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const MovementDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		batch_id: /*#__PURE__*/ z.string().uuid(),
		product_id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		type: /*#__PURE__*/ z.enum([
			'inbound',
			'outbound',
			'adjustment',
			'reservation',
			'release',
			'quarantine',
			'release_quarantine',
			'write_off',
			'return_to_maker',
			'purchase_reversal',
			'rebatch_out',
			'rebatch_in',
			'customer_return',
			'customer_return_quarantine',
			'maker_return_reversal',
			'customer_return_reversal',
			'customer_return_quarantine_reversal',
			'reversal'
		]),
		quantity: /*#__PURE__*/ z.number().int(),
		quantity_on_hand_after: /*#__PURE__*/ z.number().int().gte(0),
		reason: /*#__PURE__*/ z.string().min(1).max(500),
		actor_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		operator_person_id: /*#__PURE__*/ z.string().uuid().optional(),
		source_reference: /*#__PURE__*/ z.string().max(200).optional(),
		occurred_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		direction: /*#__PURE__*/ z.enum(['up', 'down']).optional(),
		reversible: /*#__PURE__*/ z.boolean(),
		reverses_movement_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
