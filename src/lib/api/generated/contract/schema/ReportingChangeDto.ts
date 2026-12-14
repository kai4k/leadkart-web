/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReportingChangeDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReportingChangeDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		previous_manager_id: /*#__PURE__*/ z.string().uuid().optional(),
		manager_id: /*#__PURE__*/ z.string().uuid().optional(),
		changed_by: /*#__PURE__*/ z.string().uuid().optional(),
		by_support: /*#__PURE__*/ z.boolean(),
		reason: /*#__PURE__*/ z.string().optional(),
		batch_id: /*#__PURE__*/ z.string().uuid().optional(),
		changed_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
