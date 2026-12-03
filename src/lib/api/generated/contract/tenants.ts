/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `tenants` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { AdminAddressDto, ErrorResponse, PasswordPolicyDto, TenantDto } from './common';

export const ListTenantsResponse = /*#__PURE__*/ z
	.object({ tenants: z.array(TenantDto) })
	.passthrough();
export const RegisterTenantRequest = /*#__PURE__*/ z
	.object({
		slug: z
			.string()
			.min(3)
			.max(63)
			.regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/),
		legal_name: z.string().max(200),
		display_name: z.string().max(200),
		admin_email: z.string().email(),
		admin_password: z.string().min(8),
		admin_first_name: z.string(),
		admin_last_name: z.string()
	})
	.passthrough();
export const RegisterTenantResponse = /*#__PURE__*/ z
	.object({
		tenant_id: z.string().uuid(),
		person_id: z.string().uuid(),
		membership_id: z.string().uuid()
	})
	.passthrough();
export const UpdateTenantProfileRequest = /*#__PURE__*/ z
	.object({
		legal_name: z.string().max(200),
		display_name: z.string().max(200),
		expected_version: z.number().int().gte(0).optional()
	})
	.passthrough();
export const UpdateTenantStatutoryRequest = /*#__PURE__*/ z
	.object({
		gst_number: z.string(),
		pan_number: z.string(),
		drug_licence_number: z.string(),
		expected_version: z.number().int().gte(0).optional()
	})
	.passthrough();
export const AdminAddressInput = /*#__PURE__*/ z
	.object({
		street: z.string(),
		city: z.string(),
		district: z.string(),
		state: z.string(),
		state_code: z.string(),
		pincode: z.string()
	})
	.passthrough();
export const UpdateTenantAdminContactRequest = /*#__PURE__*/ z
	.object({
		phone: z.string(),
		address: AdminAddressInput,
		expected_version: z.number().int().gte(0).optional()
	})
	.passthrough();
export const UpdateTenantSettingsRequest = /*#__PURE__*/ z
	.object({
		password_policy: PasswordPolicyDto,
		expected_version: z.number().int().gte(0).optional()
	})
	.passthrough();
export const UpdateTenantDisplayPreferencesRequest = /*#__PURE__*/ z
	.object({
		locale: z.string(),
		time_zone: z.string(),
		date_format: z.string(),
		currency: z.string(),
		expected_version: z.number().int().gte(0).optional()
	})
	.passthrough();
export const SuspendTenantRequest = /*#__PURE__*/ z
	.object({ reason: z.string().min(1) })
	.passthrough();

export { AdminAddressDto, ErrorResponse, PasswordPolicyDto, TenantDto };
