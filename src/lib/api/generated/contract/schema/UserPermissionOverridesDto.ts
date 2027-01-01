/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UserPermissionOverridesDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { GrantedOverrideDto } from './GrantedOverrideDto';

export const UserPermissionOverridesDto = /*#__PURE__*/ z
	.object({
		granted: /*#__PURE__*/ z.array(GrantedOverrideDto),
		revoked: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string())
	})
	.passthrough();
