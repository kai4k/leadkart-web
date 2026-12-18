/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `OrderEffectDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { EffectDismissalDto } from './EffectDismissalDto';

export const OrderEffectDto = /*#__PURE__*/ z
	.object({
		status: /*#__PURE__*/ z.enum(['pending', 'applied', 'failed']),
		reason: /*#__PURE__*/ z.enum(['order_moved_on', 'money_changed']).optional(),
		order_state: /*#__PURE__*/ z.string().optional(),
		dismissal: /*#__PURE__*/ EffectDismissalDto.optional()
	})
	.passthrough();
