/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `EntitlementDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const EntitlementDto = /*#__PURE__*/ z
	.object({
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		company_name: /*#__PURE__*/ z.string(),
		slug: /*#__PURE__*/ z.string(),
		mode: /*#__PURE__*/ z.enum(['paid', 'complimentary']),
		allowance_total: /*#__PURE__*/ z.number().int().nullable(),
		allowance_used: /*#__PURE__*/ z.number().int(),
		allowance_left: /*#__PURE__*/ z.number().int().nullable(),
		ends_on: /*#__PURE__*/ z.string().nullable(),
		daily_cap: /*#__PURE__*/ z.number().int().nullable(),
		used_today: /*#__PURE__*/ z.number().int(),
		set_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullable(),
		set_by_person_id: /*#__PURE__*/ z.string().uuid().nullable()
	})
	.passthrough();
