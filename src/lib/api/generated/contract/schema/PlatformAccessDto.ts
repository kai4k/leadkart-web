/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PlatformAccessDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PlatformAccessDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		kind: /*#__PURE__*/ z.enum(['read', 'write']),
		operator_person_id: /*#__PURE__*/ z.string().uuid(),
		operator_name: /*#__PURE__*/ z.string().optional(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		tenant_display_name: /*#__PURE__*/ z.string().optional(),
		method: /*#__PURE__*/ z.string(),
		route: /*#__PURE__*/ z.string(),
		path_ids: /*#__PURE__*/ z.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.string()).optional(),
		status: /*#__PURE__*/ z.number().int(),
		reason: /*#__PURE__*/ z.string(),
		occurred_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		duration_ms: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
