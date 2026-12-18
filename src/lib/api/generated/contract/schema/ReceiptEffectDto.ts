/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReceiptEffectDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReceiptEffectDto = /*#__PURE__*/ z
	.object({
		receipt_id: /*#__PURE__*/ z.string().uuid(),
		receipt_number: /*#__PURE__*/ z.string(),
		status: /*#__PURE__*/ z.literal('failed'),
		reason: /*#__PURE__*/ z.enum(['order_moved_on', 'money_changed']),
		order_state: /*#__PURE__*/ z.string(),
		occurred_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
