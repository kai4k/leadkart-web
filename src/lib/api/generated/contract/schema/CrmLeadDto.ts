/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CrmLeadDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { GstStateCode } from './GstStateCode';
import { MissingFieldGap } from './MissingFieldGap';

export const CrmLeadDto = /*#__PURE__*/ z
	.object({
		last_contacted_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		next_follow_up_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		source: /*#__PURE__*/ z.enum(['purchased', 'manual', 'imported']),
		stage: /*#__PURE__*/ z.enum([
			'new',
			'contacted',
			'interested',
			'negotiation',
			'converted',
			'lost',
			'merged'
		]),
		merged_into_id: /*#__PURE__*/ z.string().uuid().optional(),
		conversion_undo: /*#__PURE__*/ z.literal('pending').optional(),
		conversion_undo_failed_reason: /*#__PURE__*/ z.string().optional(),
		conversion_undo_until: /*#__PURE__*/ z.string().optional(),
		next_stages: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z.enum(['contacted', 'interested', 'negotiation'])
		),
		temperature: /*#__PURE__*/ z.enum(['hot', 'warm', 'cold', 'dead']),
		contact_name: /*#__PURE__*/ z.string(),
		phone_e164: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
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
		gstin: /*#__PURE__*/ z.string().min(15).max(15).optional(),
		address_line1: /*#__PURE__*/ z.string().max(200).optional(),
		address_line2: /*#__PURE__*/ z.string().max(200).optional(),
		drug_licence_numbers: /*#__PURE__*/ z.string().max(200).optional(),
		contact_person: /*#__PURE__*/ z.string().max(200).optional(),
		email: /*#__PURE__*/ z.string().max(254).optional(),
		pan_number: /*#__PURE__*/ z.string().optional(),
		tags: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		custom_fields: /*#__PURE__*/ z
			.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.string())
			.optional(),
		extra_profile: /*#__PURE__*/ z.object({}).partial().passthrough().optional(),
		assignee_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		assigned_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		source_purchase_id: /*#__PURE__*/ z.string().uuid().optional(),
		source_platform_lead_id: /*#__PURE__*/ z.string().uuid().optional(),
		import_id: /*#__PURE__*/ z.string().uuid().optional(),
		converted_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		converted_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		lost_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		lost_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		lost_reason: /*#__PURE__*/ z.string().optional(),
		lost_reason_code: /*#__PURE__*/ z
			.enum([
				'price',
				'competitor',
				'no_requirement',
				'not_reachable',
				'wrong_contact',
				'credit_terms',
				'product_not_available',
				'duplicate',
				'other'
			])
			.optional(),
		channel: /*#__PURE__*/ z
			.enum(['walk_in', 'phone', 'whatsapp', 'website', 'referral', 'exhibition', 'field', 'other'])
			.optional(),
		campaign: /*#__PURE__*/ z.string().max(80).optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		created_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		profile_updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		profile_updated_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		missing_fields: /*#__PURE__*/ z.array(MissingFieldGap),
		incomplete: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
