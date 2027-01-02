/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CustomFieldDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CustomFieldDto = /*#__PURE__*/ z.object({
	id: /*#__PURE__*/ z.string().uuid().optional(),
	label: /*#__PURE__*/ z.string().max(40),
	active: /*#__PURE__*/ z.boolean()
});
