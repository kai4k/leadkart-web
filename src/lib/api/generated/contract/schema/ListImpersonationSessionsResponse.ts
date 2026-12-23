/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListImpersonationSessionsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ImpersonationSessionDto } from './ImpersonationSessionDto';

export const ListImpersonationSessionsResponse = /*#__PURE__*/ z
	.object({
		has_more: /*#__PURE__*/ z.boolean(),
		sessions: /*#__PURE__*/ z.array(ImpersonationSessionDto)
	})
	.passthrough();
