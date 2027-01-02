/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `WebFormSettingsDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const WebFormSettingsDto = /*#__PURE__*/ z
	.object({
		enabled: /*#__PURE__*/ z.boolean(),
		key: /*#__PURE__*/ z.string().optional(),
		title: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
