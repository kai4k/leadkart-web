/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateHolidayRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateHolidayRequest = /*#__PURE__*/ z
	.object({
		on_date: /*#__PURE__*/ z.string(),
		name: /*#__PURE__*/ z.string(),
		kind: /*#__PURE__*/ z.enum(['public', 'optional'])
	})
	.passthrough();
