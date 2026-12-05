/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BrowseMarketplaceResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MarketplaceLeadDto } from './MarketplaceLeadDto';

export const BrowseMarketplaceResponse = /*#__PURE__*/ z
	.object({
		items: z.array(MarketplaceLeadDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
