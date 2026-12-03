/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas two or more tags reach (and those no operation reaches).
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ErrorResponse = /*#__PURE__*/ z
	.object({
		type: z.string().optional(),
		title: z.string().optional(),
		status: z.number().int().optional(),
		detail: z.string().optional(),
		error: z.string(),
		message: z.string().optional(),
		existing_lead_id: z.string().uuid().optional(),
		holders: z.number().int().gte(0).optional(),
		holder_names: z.array(z.string()).max(5).optional(),
		attempts_left: z.number().int().gte(0).optional(),
		reason: z.string().optional(),
		current_version: z.number().int().optional(),
		membership_id: z.string().uuid().optional(),
		period: z.string().optional(),
		product_id: z.string().uuid().optional(),
		errors: z.record(z.string(), z.array(z.string())).optional()
	})
	.passthrough();
export const AdminAddressDto = /*#__PURE__*/ z
	.object({
		street: z.string(),
		city: z.string(),
		district: z.string(),
		state: z.string(),
		state_code: z.string(),
		pincode: z.string()
	})
	.partial()
	.passthrough();
export const PasswordPolicyDto = /*#__PURE__*/ z
	.object({
		min_length: z.number().int().gte(8).lte(128),
		require_uppercase: z.boolean(),
		require_lowercase: z.boolean(),
		require_digit: z.boolean(),
		require_symbol: z.boolean(),
		max_failed_attempts: z.number().int().gte(3).lte(50),
		lockout_minutes: z.number().int().gte(0).lte(1440)
	})
	.passthrough();
export const TenantDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		version: z.number().int().gte(0),
		slug: z.string(),
		legal_name: z.string(),
		display_name: z.string(),
		status: z.enum(['pending', 'active', 'suspended']),
		created_at: z.string().datetime({ offset: true }),
		activated_at: z.string().datetime({ offset: true }).optional(),
		suspended_at: z.string().datetime({ offset: true }).optional(),
		gst_number: z.string().optional(),
		pan_number: z.string().optional(),
		drug_licence_number: z.string().optional(),
		admin_phone: z.string().optional(),
		admin_address: AdminAddressDto,
		password_policy: PasswordPolicyDto,
		locale: z.string().optional(),
		time_zone: z.string().optional(),
		date_format: z.string().optional(),
		currency: z.string().optional()
	})
	.passthrough();
export const GrantedOverrideDto = /*#__PURE__*/ z
	.object({ name: z.string(), expires_at: z.string().datetime({ offset: true }).optional() })
	.passthrough();
export const UserPermissionOverridesDto = /*#__PURE__*/ z
	.object({ granted: z.array(GrantedOverrideDto), revoked: z.array(z.string()) })
	.passthrough();
export const UserHandoverDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		status: z.enum(['running', 'done', 'needs_owner', 'needs_attention']),
		requests_cancelled: z.number().int(),
		reports: z
			.object({
				to: z.string().uuid().optional(),
				moved: z.number().int(),
				skipped: z.number().int()
			})
			.passthrough(),
		work: z.array(
			z
				.object({
					kind: z.enum(['leads', 'tasks']),
					to: z.string().uuid().optional(),
					chosen: z.enum(['manager', 'member', 'auto', 'fallback']),
					assigned: z.number().int(),
					left: z.number().int()
				})
				.passthrough()
		)
	})
	.passthrough();
export const UserDto = /*#__PURE__*/ z
	.object({
		membership_id: z.string().uuid(),
		person_id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		email: z.string(),
		first_name: z.string(),
		last_name: z.string(),
		status: z.enum(['active', 'inactive']),
		designation: z.string().optional(),
		department: z.string().optional(),
		status_message: z.string().optional(),
		joined_at: z.string().datetime({ offset: true }).optional(),
		left_at: z.string().datetime({ offset: true }).optional(),
		reports_to: z.string().uuid().optional(),
		role_ids: z.array(z.string().uuid()),
		tenant_display_name: z.string().optional(),
		tenant_slug: z.string().optional(),
		permission_overrides: UserPermissionOverridesDto.optional(),
		overrides_version: z.string().optional(),
		handover: UserHandoverDto.optional()
	})
	.passthrough();
export const StatusCounts = /*#__PURE__*/ z
	.object({ active: z.number().int(), inactive: z.number().int() })
	.passthrough();
