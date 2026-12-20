/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ShareLinkListDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ShareLinkDto } from './ShareLinkDto';

export const ShareLinkListDto = /*#__PURE__*/ z
	.object({ items: /*#__PURE__*/ z.array(ShareLinkDto), has_more: /*#__PURE__*/ z.boolean() })
	.passthrough();
