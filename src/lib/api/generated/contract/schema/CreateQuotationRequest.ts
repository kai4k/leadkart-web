/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateQuotationRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { QuotationLineRequest } from './QuotationLineRequest';

export const CreateQuotationRequest = /*#__PURE__*/ z.object({
	customer_lead_id: z.string().uuid(),
	items: z.array(QuotationLineRequest).max(200),
	note: z.string().optional(),
	credit_terms_days: z.number().int().gte(0).lte(365).optional()
});
