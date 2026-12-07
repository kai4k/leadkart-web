/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyOptionDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CompanyOptionDto = /*#__PURE__*/ z
	.object({
		membership_id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		company_name: z.string()
	})
	.passthrough();
