/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LogReminderRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LogReminderRequest = /*#__PURE__*/ z
	.object({
		channel: z.enum(['whatsapp', 'call', 'email', 'visit', 'other']),
		note: z.string().max(500).optional()
	})
	.passthrough();
