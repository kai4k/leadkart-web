/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MonthRange` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const MonthRange = /*#__PURE__*/ z
	.object({
		from: /*#__PURE__*/ z.string().regex(/^\d{4}-\d{2}$/),
		to: /*#__PURE__*/ z.string().regex(/^\d{4}-\d{2}$/)
	})
	.passthrough();
