/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyChoiceListRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CompanyChoiceListRequest = /*#__PURE__*/ z
	.object({ company_choice_token: /*#__PURE__*/ z.string() })
	.passthrough();
