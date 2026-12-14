/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListTenantsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { TenantDto } from './TenantDto';

export const ListTenantsResponse = /*#__PURE__*/ z
	.object({ tenants: /*#__PURE__*/ z.array(TenantDto) })
	.passthrough();
