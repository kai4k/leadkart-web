/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateReminderResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CreateReminderResponse = /*#__PURE__*/ z
	.object({ reminder_id: /*#__PURE__*/ z.string().uuid() })
	.passthrough();
