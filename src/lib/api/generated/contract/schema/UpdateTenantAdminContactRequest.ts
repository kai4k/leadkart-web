/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateTenantAdminContactRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { AdminAddressInput } from './AdminAddressInput';

export const UpdateTenantAdminContactRequest = /*#__PURE__*/ z
	.object({
		phone: /*#__PURE__*/ z.string(),
		address: AdminAddressInput,
		expected_version: /*#__PURE__*/ z.number().int().gte(0).optional()
	})
	.passthrough();
