/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyScheduleClassDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CompanyScheduleClassDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		label: /*#__PURE__*/ z.string().max(40),
		active: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
