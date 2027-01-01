/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CatalogueLeadDetailDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { CatalogueLeadDto } from './CatalogueLeadDto';
import { LeadBuyerDto } from './LeadBuyerDto';

export const CatalogueLeadDetailDto = /*#__PURE__*/ CatalogueLeadDto.and(
	/*#__PURE__*/ z
		.object({
			street: /*#__PURE__*/ z.string(),
			dosage_forms: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
			buyers: /*#__PURE__*/ z.array(LeadBuyerDto)
		})
		.passthrough()
);
