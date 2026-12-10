/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LogMovementRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LogMovementRequest = /*#__PURE__*/ z
	.object({
		type: /*#__PURE__*/ z.enum([
			'inbound',
			'outbound',
			'adjustment',
			'quarantine',
			'release_quarantine',
			'write_off',
			'return_to_maker'
		]),
		quantity: /*#__PURE__*/ z.number().int().gte(1),
		direction: /*#__PURE__*/ z.enum(['up', 'down']).optional(),
		reason: /*#__PURE__*/ z.string().min(1).max(500),
		source_reference: /*#__PURE__*/ z.string().max(200).optional()
	})
	.passthrough();
