/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ErrorResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { CompanyOptionDto } from './CompanyOptionDto';

export const ErrorResponse = /*#__PURE__*/ z
	.object({
		type: /*#__PURE__*/ z.string().optional(),
		title: /*#__PURE__*/ z.string().optional(),
		status: /*#__PURE__*/ z.number().int().optional(),
		detail: /*#__PURE__*/ z.string().optional(),
		error: /*#__PURE__*/ z.string(),
		message: /*#__PURE__*/ z.string().optional(),
		existing_lead_id: /*#__PURE__*/ z.string().uuid().optional(),
		twin_row_id: /*#__PURE__*/ z.string().uuid().optional(),
		holders: /*#__PURE__*/ z.number().int().gte(0).optional(),
		holder_names: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).max(5).optional(),
		attempts_left: /*#__PURE__*/ z.number().int().gte(0).optional(),
		reason: /*#__PURE__*/ z.string().optional(),
		current_version: /*#__PURE__*/ z.number().int().optional(),
		membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		membership_status: /*#__PURE__*/ z.enum(['active', 'inactive']).optional(),
		period: /*#__PURE__*/ z.string().optional(),
		product_id: /*#__PURE__*/ z.string().uuid().optional(),
		company_choice_token: /*#__PURE__*/ z.string().optional(),
		mfa_token: /*#__PURE__*/ z.string().optional(),
		expires_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		companies: /*#__PURE__*/ z.array(CompanyOptionDto).optional(),
		errors: /*#__PURE__*/ z
			.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()))
			.optional()
	})
	.passthrough();
