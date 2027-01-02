/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateLeadRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { GstStateCode } from './GstStateCode';

export const UpdateLeadRequest = /*#__PURE__*/ z
	.object({
		contact_name: /*#__PURE__*/ z.string().max(200),
		phone_e164: /*#__PURE__*/ z.string(),
		city: /*#__PURE__*/ z.string(),
		district: /*#__PURE__*/ z.string(),
		state_code: /*#__PURE__*/ z.union([GstStateCode, /*#__PURE__*/ z.string()]),
		pincode: /*#__PURE__*/ z.string(),
		business_type: /*#__PURE__*/ z.enum(['', 'PCD', 'ThirdParty']),
		medicine_system: /*#__PURE__*/ z.enum(['', 'Allopathic', 'Ayurvedic']),
		channel: /*#__PURE__*/ z.enum([
			'',
			'walk_in',
			'phone',
			'whatsapp',
			'website',
			'referral',
			'exhibition',
			'field',
			'other'
		]),
		campaign: /*#__PURE__*/ z.string().max(80),
		gstin: /*#__PURE__*/ z.string(),
		address_line1: /*#__PURE__*/ z.string().max(200),
		address_line2: /*#__PURE__*/ z.string().max(200),
		drug_licence_numbers: /*#__PURE__*/ z.string().max(200),
		contact_person: /*#__PURE__*/ z.string().max(200),
		email: /*#__PURE__*/ z.string().max(254),
		pan_number: /*#__PURE__*/ z.string(),
		tags: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).max(20),
		custom_fields: /*#__PURE__*/ z.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.string())
	})
	.partial();
