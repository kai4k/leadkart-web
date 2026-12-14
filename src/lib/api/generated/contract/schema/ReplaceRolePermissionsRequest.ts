/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReplaceRolePermissionsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReplaceRolePermissionsRequest = /*#__PURE__*/ z
	.object({ permissions: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()) })
	.passthrough();
