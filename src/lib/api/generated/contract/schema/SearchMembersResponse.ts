/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SearchMembersResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MemberHitDto } from './MemberHitDto';

export const SearchMembersResponse = /*#__PURE__*/ z
	.object({ members: /*#__PURE__*/ z.array(MemberHitDto) })
	.passthrough();
