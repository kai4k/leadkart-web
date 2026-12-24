/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SavedViewListDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { SavedViewDto } from './SavedViewDto';

export const SavedViewListDto = /*#__PURE__*/ z
	.object({ has_more: /*#__PURE__*/ z.boolean(), items: /*#__PURE__*/ z.array(SavedViewDto) })
	.passthrough();
