/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateLeadRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { GstStateCode } from './GstStateCode';

export const CreateLeadRequest = /*#__PURE__*/ z.object({
	contact_name: /*#__PURE__*/ z.string().max(200),
	phone_e164: /*#__PURE__*/ z.string(),
	city: /*#__PURE__*/ z.string().optional(),
	district: /*#__PURE__*/ z.string().optional(),
	state_code: /*#__PURE__*/ GstStateCode.optional(),
	pincode: /*#__PURE__*/ z.string(),
	business_type: /*#__PURE__*/ z.enum(['PCD', 'ThirdParty']).optional(),
	medicine_system: /*#__PURE__*/ z.enum(['Allopathic', 'Ayurvedic']).optional(),
	channel: /*#__PURE__*/ z
		.enum([
			'',
			'walk_in',
			'phone',
			'whatsapp',
			'website',
			'referral',
			'exhibition',
			'field',
			'other'
		])
		.optional(),
	campaign: /*#__PURE__*/ z.string().max(80).optional(),
	assignee_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
	gstin: /*#__PURE__*/ z.string().optional(),
	address_line1: /*#__PURE__*/ z.string().max(200).optional(),
	address_line2: /*#__PURE__*/ z.string().max(200).optional(),
	drug_licence_numbers: /*#__PURE__*/ z.string().max(200).optional(),
	contact_person: /*#__PURE__*/ z.string().max(200).optional(),
	email: /*#__PURE__*/ z.string().max(254).optional(),
	pan_number: /*#__PURE__*/ z.string().optional(),
	tags: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).max(20).optional(),
	custom_fields: /*#__PURE__*/ z
		.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.string())
		.optional()
});
