/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SessionDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SessionDto = /*#__PURE__*/ z
	.object({
		family_id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		device_label: /*#__PURE__*/ z.string(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		last_used_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		is_current: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
