/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateUserRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateUserRequest = /*#__PURE__*/ z
	.object({
		email: /*#__PURE__*/ z.string().email(),
		password: /*#__PURE__*/ z.string().min(8),
		first_name: /*#__PURE__*/ z.string(),
		last_name: /*#__PURE__*/ z.string(),
		manager_id: /*#__PURE__*/ z.string().uuid().optional(),
		manager_reason: /*#__PURE__*/ z.string().max(500).optional(),
		mobile: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
