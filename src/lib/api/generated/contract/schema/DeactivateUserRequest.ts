/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DeactivateUserRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { HandoverRequestDto } from './HandoverRequestDto';

export const DeactivateUserRequest = /*#__PURE__*/ z
	.object({ reason: z.string().min(1).max(500), handover: HandoverRequestDto.optional() })
	.passthrough();
