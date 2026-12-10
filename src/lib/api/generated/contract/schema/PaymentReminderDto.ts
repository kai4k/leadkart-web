/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PaymentReminderDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PaymentReminderDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		channel: /*#__PURE__*/ z.enum(['whatsapp', 'call', 'email', 'visit', 'other']),
		note: /*#__PURE__*/ z.string(),
		reminded_by: /*#__PURE__*/ z.string().uuid(),
		reminded_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
