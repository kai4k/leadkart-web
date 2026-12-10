/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListPersonMembershipsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { UserDto } from './UserDto';

export const ListPersonMembershipsResponse = /*#__PURE__*/ z
	.object({ memberships: /*#__PURE__*/ z.array(UserDto) })
	.passthrough();
