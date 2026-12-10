/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CrmLeadDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { GstStateCode } from './GstStateCode';

export const CrmLeadDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		source: /*#__PURE__*/ z.enum(['purchased', 'manual']),
		stage: /*#__PURE__*/ z.enum([
			'new',
			'contacted',
			'interested',
			'negotiation',
			'converted',
			'lost'
		]),
		temperature: /*#__PURE__*/ z.enum(['hot', 'warm', 'cold', 'dead']),
		contact_name: /*#__PURE__*/ z.string(),
		phone_e164: /*#__PURE__*/ z.string(),
		city: /*#__PURE__*/ z.string().optional(),
		district: /*#__PURE__*/ z.string().optional(),
		state_code: /*#__PURE__*/ GstStateCode.optional(),
		state: /*#__PURE__*/ z.string().optional(),
		pincode: /*#__PURE__*/ z.string().optional(),
		business_type: /*#__PURE__*/ z.enum(['', 'PCD', 'ThirdParty']).optional(),
		medicine_system: /*#__PURE__*/ z.enum(['', 'Allopathic', 'Ayurvedic']).optional(),
		order_value: /*#__PURE__*/ z
			.enum(['', 'Below5000', 'Upto25000', 'Upto50000', 'Above50000'])
			.optional(),
		buy_timeline: /*#__PURE__*/ z
			.enum(['', 'WithinWeek', 'Within15Days', 'WithinMonth'])
			.optional(),
		has_drug_licence: /*#__PURE__*/ z.boolean(),
		has_gst: /*#__PURE__*/ z.boolean(),
		gst_verified: /*#__PURE__*/ z.boolean(),
		product_ranges: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		dosage_forms: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		extra_profile: /*#__PURE__*/ z.object({}).partial().passthrough().optional(),
		assignee_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		assigned_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		source_purchase_id: /*#__PURE__*/ z.string().uuid().optional(),
		source_platform_lead_id: /*#__PURE__*/ z.string().uuid().optional(),
		converted_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		converted_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		lost_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		lost_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		lost_reason: /*#__PURE__*/ z.string().optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		created_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		profile_updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		profile_updated_by_membership_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
