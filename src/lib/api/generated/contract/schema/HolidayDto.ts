/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HolidayDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HolidayDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		on_date: /*#__PURE__*/ z.string(),
		name: /*#__PURE__*/ z.string(),
		kind: /*#__PURE__*/ z.enum(['public', 'optional']),
		active: /*#__PURE__*/ z.boolean(),
		deactivation_reason: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
