/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DoNotContactDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const DoNotContactDto = /*#__PURE__*/ z
	.object({
		on: /*#__PURE__*/ z.boolean(),
		reason: /*#__PURE__*/ z.string(),
		set_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullable(),
		set_by_membership_id: /*#__PURE__*/ z.string().uuid().nullable()
	})
	.passthrough();
