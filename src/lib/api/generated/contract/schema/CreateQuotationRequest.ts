/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateQuotationRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { QuotationLineRequest } from './QuotationLineRequest';

export const CreateQuotationRequest = /*#__PURE__*/ z.object({
	customer_lead_id: /*#__PURE__*/ z.string().uuid(),
	items: /*#__PURE__*/ z.array(QuotationLineRequest).max(200),
	note: /*#__PURE__*/ z.string().optional(),
	credit_terms_days: /*#__PURE__*/ z.number().int().gte(0).lte(365).optional()
});
