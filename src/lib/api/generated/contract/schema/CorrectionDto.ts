/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CorrectionDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CorrectionDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		membership_id: /*#__PURE__*/ z.string().uuid(),
		member_name: /*#__PURE__*/ z.string(),
		business_date: /*#__PURE__*/ z.string(),
		started_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		ended_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		reason: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.enum(['pending', 'approved', 'rejected', 'cancelled']),
		requested_by: /*#__PURE__*/ z.string().uuid(),
		requested_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		manager_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		decided_by: /*#__PURE__*/ z.string().uuid().optional(),
		decided_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		decision_reason: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
