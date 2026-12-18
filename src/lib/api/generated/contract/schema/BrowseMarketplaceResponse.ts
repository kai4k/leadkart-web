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
		items: /*#__PURE__*/ z.array(MarketplaceLeadDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional(),
		sort: /*#__PURE__*/ z.string(),
		account_block: /*#__PURE__*/ z.string().nullable()
	})
	.passthrough();
