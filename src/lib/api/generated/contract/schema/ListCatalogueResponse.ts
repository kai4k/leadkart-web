/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListCatalogueResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CatalogueLeadDto } from './CatalogueLeadDto';

export const ListCatalogueResponse = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(CatalogueLeadDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional(),
		sort: /*#__PURE__*/ z.string()
	})
	.passthrough();
