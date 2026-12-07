/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ErrorResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CompanyOptionDto } from './CompanyOptionDto';

export const ErrorResponse = /*#__PURE__*/ z
	.object({
		type: z.string().optional(),
		title: z.string().optional(),
		status: z.number().int().optional(),
		detail: z.string().optional(),
		error: z.string(),
		message: z.string().optional(),
		existing_lead_id: z.string().uuid().optional(),
		holders: z.number().int().gte(0).optional(),
		holder_names: z.array(z.string()).max(5).optional(),
		attempts_left: z.number().int().gte(0).optional(),
		reason: z.string().optional(),
		current_version: z.number().int().optional(),
		membership_id: z.string().uuid().optional(),
		period: z.string().optional(),
		product_id: z.string().uuid().optional(),
		company_choice_token: z.string().optional(),
		expires_at: z.string().datetime({ offset: true }).optional(),
		companies: z.array(CompanyOptionDto).optional(),
		errors: z.record(z.string(), z.array(z.string())).optional()
	})
	.passthrough();
