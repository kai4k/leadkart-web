/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ContactDetailDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ContactHolderDto } from './ContactHolderDto';
import { DoNotContactDto } from './DoNotContactDto';
import { UnverifiedContactDto } from './UnverifiedContactDto';

export const ContactDetailDto = /*#__PURE__*/ UnverifiedContactDto.and(
	/*#__PURE__*/ z
		.object({
			rejection_reason: /*#__PURE__*/ z.string(),
			rejection_reason_code: /*#__PURE__*/ z.string(),
			publishing: /*#__PURE__*/ z.boolean(),
			email: /*#__PURE__*/ z.string(),
			pincode: /*#__PURE__*/ z.string(),
			district: /*#__PURE__*/ z.string(),
			street: /*#__PURE__*/ z.string(),
			has_drug_licence: /*#__PURE__*/ z.boolean(),
			has_gst: /*#__PURE__*/ z.boolean(),
			gst_number: /*#__PURE__*/ z.string(),
			has_pan: /*#__PURE__*/ z.boolean(),
			pan_number: /*#__PURE__*/ z.string(),
			business_type: /*#__PURE__*/ z.string(),
			medicine_system: /*#__PURE__*/ z.string(),
			product_ranges: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
			dosage_forms: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
			order_value: /*#__PURE__*/ z.string(),
			buy_timeline: /*#__PURE__*/ z.string(),
			platform_lead_id: /*#__PURE__*/ z.string().uuid().nullable(),
			verified_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullable(),
			rejected_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullable(),
			do_not_contact_mark: DoNotContactDto,
			duplicates: /*#__PURE__*/ z.array(ContactHolderDto),
			duplicates_more: /*#__PURE__*/ z.boolean(),
			calls_count: /*#__PURE__*/ z.number().int()
		})
		.passthrough()
);
