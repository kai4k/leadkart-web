/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetNotificationPreferenceRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const SetNotificationPreferenceRequest = /*#__PURE__*/ z
	.object({ muted: /*#__PURE__*/ z.boolean() })
	.passthrough();
