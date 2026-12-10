/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyChoiceListResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CompanyOptionDto } from './CompanyOptionDto';

export const CompanyChoiceListResponse = /*#__PURE__*/ z
	.object({
		companies: /*#__PURE__*/ z.array(CompanyOptionDto),
		expires_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
