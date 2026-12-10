/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MovementDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MovementDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		batch_id: z.string().uuid(),
		product_id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		type: z.enum([
			'inbound',
			'outbound',
			'adjustment',
			'reservation',
			'release',
			'quarantine',
			'release_quarantine',
			'write_off',
			'return_to_maker'
		]),
		quantity: z.number().int(),
		quantity_on_hand_after: z.number().int().gte(0),
		reason: z.string().min(1).max(500),
		actor_membership_id: z.string().uuid().optional(),
		operator_person_id: z.string().uuid().optional(),
		source_reference: z.string().max(200).optional(),
		occurred_at: z.string().datetime({ offset: true }),
		direction: z.enum(['up', 'down']).optional()
	})
	.passthrough();
