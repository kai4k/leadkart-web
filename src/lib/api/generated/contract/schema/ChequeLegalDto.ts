/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequeLegalDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ChequeLegalDto = /*#__PURE__*/ z
	.object({
		stage: z.enum([
			'not_eligible',
			'notice_pending',
			'awaiting_service',
			'payment_window',
			'complaint_window',
			'complaint_filed',
			'settled',
			'lapsed'
		]),
		notice_due_by: z.union([z.string(), z.null()]),
		payment_due_by: z.union([z.string(), z.null()]),
		complaint_from: z.union([z.string(), z.null()]),
		complaint_by: z.union([z.string(), z.null()]),
		next_deadline: z.union([z.string(), z.null()]),
		next_deadline_of: z.enum(['', 'notice', 'payment', 'complaint']),
		days_left: z.union([z.number(), z.null()])
	})
	.passthrough();
