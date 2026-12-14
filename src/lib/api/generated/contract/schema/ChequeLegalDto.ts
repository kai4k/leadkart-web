/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequeLegalDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ChequeLegalDto = /*#__PURE__*/ z
	.object({
		stage: /*#__PURE__*/ z.enum([
			'not_eligible',
			'notice_pending',
			'awaiting_service',
			'payment_window',
			'complaint_window',
			'complaint_filed',
			'settled',
			'lapsed'
		]),
		notice_due_by: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		payment_due_by: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		complaint_from: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		complaint_by: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		next_deadline: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		next_deadline_of: /*#__PURE__*/ z.enum(['', 'notice', 'payment', 'complaint']),
		days_left: /*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()])
	})
	.passthrough();
