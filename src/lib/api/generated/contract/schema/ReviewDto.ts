/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReviewDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReviewDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		membership_id: /*#__PURE__*/ z.string().uuid(),
		member_name: /*#__PURE__*/ z.string(),
		month: /*#__PURE__*/ z.string(),
		reviewer_membership_id: /*#__PURE__*/ z.string().uuid(),
		reviewer_name: /*#__PURE__*/ z.string(),
		rating: /*#__PURE__*/ z.number().int().nullable(),
		strengths: /*#__PURE__*/ z.string(),
		improvements: /*#__PURE__*/ z.string(),
		goals: /*#__PURE__*/ z.string(),
		manager_note: /*#__PURE__*/ z.string().optional(),
		state: /*#__PURE__*/ z.string(),
		shared_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullish(),
		amended_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullish(),
		acknowledged_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullish(),
		acknowledgement_comment: /*#__PURE__*/ z.string().optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
