/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CrmLeadDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { GstStateCode } from './GstStateCode';
import { MissingFieldGap } from './MissingFieldGap';

export const CrmLeadDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		source: z.enum(['purchased', 'manual', 'imported']),
		stage: z.enum(['new', 'contacted', 'interested', 'negotiation', 'converted', 'lost']),
		temperature: z.enum(['hot', 'warm', 'cold', 'dead']),
		contact_name: z.string(),
		phone_e164: z.union([z.string(), z.null()]),
		city: z.string().optional(),
		district: z.string().optional(),
		state_code: GstStateCode.optional(),
		state: z.string().optional(),
		pincode: z.string().optional(),
		business_type: z.enum(['', 'PCD', 'ThirdParty']).optional(),
		medicine_system: z.enum(['', 'Allopathic', 'Ayurvedic']).optional(),
		order_value: z.enum(['', 'Below5000', 'Upto25000', 'Upto50000', 'Above50000']).optional(),
		buy_timeline: z.enum(['', 'WithinWeek', 'Within15Days', 'WithinMonth']).optional(),
		has_drug_licence: z.boolean(),
		has_gst: z.boolean(),
		gst_verified: z.boolean(),
		product_ranges: z.array(z.string()).optional(),
		dosage_forms: z.array(z.string()).optional(),
		gstin: z.string().min(15).max(15).optional(),
		address_line1: z.string().max(200).optional(),
		address_line2: z.string().max(200).optional(),
		drug_licence_numbers: z.string().max(200).optional(),
		contact_person: z.string().max(200).optional(),
		extra_profile: z.object({}).partial().passthrough().optional(),
		assignee_membership_id: z.string().uuid().optional(),
		assigned_at: z.string().datetime({ offset: true }).optional(),
		source_purchase_id: z.string().uuid().optional(),
		source_platform_lead_id: z.string().uuid().optional(),
		import_id: z.string().uuid().optional(),
		converted_at: z.string().datetime({ offset: true }).optional(),
		converted_by_membership_id: z.string().uuid().optional(),
		lost_at: z.string().datetime({ offset: true }).optional(),
		lost_by_membership_id: z.string().uuid().optional(),
		lost_reason: z.string().optional(),
		created_at: z.string().datetime({ offset: true }),
		created_by_membership_id: z.string().uuid().optional(),
		profile_updated_at: z.string().datetime({ offset: true }).optional(),
		profile_updated_by_membership_id: z.string().uuid().optional(),
		missing_fields: z.array(MissingFieldGap),
		incomplete: z.boolean()
	})
	.passthrough();
