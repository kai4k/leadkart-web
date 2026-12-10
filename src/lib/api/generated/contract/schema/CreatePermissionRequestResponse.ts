/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreatePermissionRequestResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreatePermissionRequestResponse = /*#__PURE__*/ z
	.object({
		request_id: /*#__PURE__*/ z.string().uuid(),
		approver_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		status: /*#__PURE__*/ z.literal('pending')
	})
	.passthrough();
