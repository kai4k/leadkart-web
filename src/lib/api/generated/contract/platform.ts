/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `platform` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import {
	AdminAddressDto,
	ErrorResponse,
	GrantedOverrideDto,
	PasswordPolicyDto,
	TenantDto,
	UserDto,
	UserHandoverDto,
	UserPermissionOverridesDto
} from './common';

export const ListAllTenantsResponse = /*#__PURE__*/ z
	.object({
		tenants: z.array(TenantDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional(),
		status_counts: z
			.object({ active: z.number().int(), suspended: z.number().int(), pending: z.number().int() })
			.passthrough()
			.optional()
	})
	.passthrough();
export const PersonDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		email: z.string(),
		first_name: z.string(),
		last_name: z.string(),
		is_active: z.boolean(),
		is_globally_suspended: z.boolean(),
		global_suspension_reason: z.string().optional(),
		globally_suspended_at: z.string().datetime({ offset: true }).optional(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const ListPersonMembershipsResponse = /*#__PURE__*/ z
	.object({ memberships: z.array(UserDto) })
	.passthrough();
export const UpdatePersonProfileRequest = /*#__PURE__*/ z
	.object({ first_name: z.string(), last_name: z.string() })
	.partial()
	.passthrough();
export const GlobalSuspendPersonRequest = /*#__PURE__*/ z
	.object({ reason: z.string().min(1) })
	.passthrough();
export const PlatformAccessDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		kind: z.enum(['read', 'write']),
		operator_person_id: z.string().uuid(),
		operator_name: z.string().optional(),
		tenant_id: z.string().uuid(),
		tenant_display_name: z.string().optional(),
		method: z.string(),
		route: z.string(),
		path_ids: z.record(z.string(), z.string()).optional(),
		status: z.number().int(),
		reason: z.string(),
		occurred_at: z.string().datetime({ offset: true }),
		duration_ms: z.number().int()
	})
	.passthrough();
export const ListPlatformAccessResponse = /*#__PURE__*/ z
	.object({
		entries: z.array(PlatformAccessDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PlatformStatsDeltas = /*#__PURE__*/ z
	.object({
		window: z.enum(['24h', '7d', '30d']),
		tenants_total: z.number().int(),
		tenants_active: z.number().int(),
		persons_total: z.number().int(),
		memberships_active: z.number().int()
	})
	.passthrough();
export const PlatformStatsResponse = /*#__PURE__*/ z
	.object({
		tenants_total: z.number().int(),
		tenants_active: z.number().int(),
		tenants_suspended: z.number().int(),
		persons_total: z.number().int(),
		memberships_active: z.number().int(),
		deltas: PlatformStatsDeltas.optional()
	})
	.passthrough();
export const CreateImpersonationSessionRequest = /*#__PURE__*/ z
	.object({
		target_tenant_id: z.string().uuid(),
		reason: z.string().min(10),
		duration_minutes: z.number().int().gte(1).lte(240).optional().default(30)
	})
	.passthrough();
export const CreateImpersonationSessionResponse = /*#__PURE__*/ z
	.object({
		session_id: z.string().uuid(),
		tenant_display_name: z.string(),
		expires_at_utc: z.string().datetime({ offset: true }),
		access_token: z.string(),
		access_token_expires_at_utc: z.string().datetime({ offset: true }),
		token_type: z.literal('Bearer')
	})
	.passthrough();
export const ImpersonationSessionDto = /*#__PURE__*/ z
	.object({
		session_id: z.string().uuid(),
		operator_id: z.string().uuid(),
		target_tenant_id: z.string().uuid(),
		tenant_display_name: z.string(),
		reason: z.string(),
		created_at: z.string().datetime({ offset: true }),
		expires_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const ListImpersonationSessionsResponse = /*#__PURE__*/ z
	.object({ sessions: z.array(ImpersonationSessionDto) })
	.passthrough();
export const CreateUnverifiedContactRequest = /*#__PURE__*/ z
	.object({
		contact_name: z.string().min(2).max(200),
		mobile_e164: z.string().regex(/^\+91[0-9]{10}$/),
		email: z.string().optional(),
		pincode: z.string().regex(/^[0-9]{6}$/),
		city: z.string(),
		district: z.string(),
		state: z.string(),
		street: z.string().optional(),
		has_drug_licence: z.boolean(),
		has_gst: z.boolean(),
		gst_number: z.string().optional(),
		has_pan: z.boolean(),
		pan_number: z.string().optional(),
		business_type: z.enum(['PCD', 'ThirdParty']),
		medicine_system: z.enum(['Allopathic', 'Ayurvedic']),
		product_ranges: z.array(z.string()).optional(),
		dosage_forms: z.array(z.string()).optional(),
		order_value: z.enum(['Below5000', 'Upto25000', 'Upto50000', 'Above50000']),
		buy_timeline: z.enum(['WithinWeek', 'Within15Days', 'WithinMonth'])
	})
	.passthrough();
export const CreateUnverifiedContactResponse = /*#__PURE__*/ z
	.object({ contact_id: z.string().uuid() })
	.passthrough();
export const UnverifiedContactDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		state: z.enum(['new', 'in_call', 'verified', 'rejected', 'busy']),
		contact_name: z.string(),
		mobile_e164: z.string(),
		city: z.string().optional(),
		state_geo: z.string().optional(),
		created_at: z.string().datetime({ offset: true }),
		created_by_membership_id: z.string().uuid()
	})
	.passthrough();
export const ListUnverifiedContactsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(UnverifiedContactDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const LogVerificationCallRequest = /*#__PURE__*/ z
	.object({
		outcome: z.enum(['verified', 'rejected', 'busy', 'no_answer', 'wrong_number']),
		notes: z.string().optional(),
		callback_window_start_at: z.string().datetime({ offset: true }).optional(),
		callback_window_end_at: z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
export const LogVerificationCallResponse = /*#__PURE__*/ z
	.object({ call_id: z.string().uuid() })
	.passthrough();
export const VerifyUnverifiedContactResponse = /*#__PURE__*/ z
	.object({ platform_lead_id: z.string().uuid() })
	.passthrough();
export const RejectUnverifiedContactRequest = /*#__PURE__*/ z
	.object({ reason: z.string().min(1) })
	.passthrough();
export const MarketplaceLeadDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		contact_name: z.string(),
		city: z.string(),
		district: z.string(),
		state: z.string(),
		pincode: z.string(),
		has_drug_licence: z.boolean(),
		has_gst: z.boolean(),
		gst_verified: z.boolean(),
		has_pan: z.boolean(),
		business_type: z.string(),
		medicine_system: z.string(),
		product_ranges: z.array(z.string()).optional(),
		dosage_forms: z.array(z.string()).optional(),
		order_value: z.string(),
		buy_timeline: z.string(),
		verified_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const BrowseMarketplaceResponse = /*#__PURE__*/ z
	.object({
		items: z.array(MarketplaceLeadDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const PurchaseLeadRequest = /*#__PURE__*/ z
	.object({ amount_paisa: z.number().int().gte(1) })
	.passthrough();
export const PurchaseLeadResponse = /*#__PURE__*/ z
	.object({ purchase_id: z.string().uuid(), platform_lead_id: z.string().uuid() })
	.passthrough();
export const TopupLeadCreditsRequest = /*#__PURE__*/ z
	.object({
		tenant_id: z.string().uuid(),
		delta: z.number().int().gte(1),
		reason: z.string().min(1)
	})
	.passthrough();
export const TopupLeadCreditsResponse = /*#__PURE__*/ z
	.object({ tenant_id: z.string().uuid(), new_balance: z.number().int() })
	.passthrough();
export const LeadCreditBalanceResponse = /*#__PURE__*/ z
	.object({ tenant_id: z.string().uuid(), balance: z.number().int() })
	.passthrough();

export {
	AdminAddressDto,
	ErrorResponse,
	GrantedOverrideDto,
	PasswordPolicyDto,
	TenantDto,
	UserDto,
	UserHandoverDto,
	UserPermissionOverridesDto
};
