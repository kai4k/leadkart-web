/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyOptionDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CompanyOptionDto = /*#__PURE__*/ z
	.object({
		membership_id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		company_name: /*#__PURE__*/ z.string()
	})
	.passthrough();
