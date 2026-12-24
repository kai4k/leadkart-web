/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `InvoiceDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { InvoiceTaxLineDto } from './InvoiceTaxLineDto';
import { OrderLineItemDto } from './OrderLineItemDto';

export const InvoiceDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		order_id: /*#__PURE__*/ z.string().uuid(),
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		buyer: /*#__PURE__*/ z
			.object({
				name: /*#__PURE__*/ z.string(),
				gstin: /*#__PURE__*/ z.string(),
				contact_person: /*#__PURE__*/ z.string(),
				phone_e164: /*#__PURE__*/ z.string(),
				email: /*#__PURE__*/ z.string(),
				address_line1: /*#__PURE__*/ z.string(),
				address_line2: /*#__PURE__*/ z.string(),
				city: /*#__PURE__*/ z.string(),
				district: /*#__PURE__*/ z.string(),
				pincode: /*#__PURE__*/ z.string(),
				state_code: /*#__PURE__*/ z.string(),
				pan: /*#__PURE__*/ z.string(),
				drug_licence_numbers: /*#__PURE__*/ z.string()
			})
			.passthrough(),
		number_display: /*#__PURE__*/ z.string(),
		items: /*#__PURE__*/ z.array(OrderLineItemDto),
		subtotal_paise: /*#__PURE__*/ z.number().int(),
		tax_paise: /*#__PURE__*/ z.number().int(),
		grand_total_paise: /*#__PURE__*/ z.number().int(),
		place_of_supply: /*#__PURE__*/ z.string().regex(/^[0-9]{2}$/),
		company_state_code: /*#__PURE__*/ z.string().regex(/^[0-9]{2}$/),
		cgst_paise: /*#__PURE__*/ z.number().int().gte(0),
		sgst_paise: /*#__PURE__*/ z.number().int().gte(0),
		igst_paise: /*#__PURE__*/ z.number().int().gte(0),
		round_off_paise: /*#__PURE__*/ z.number().int().gte(-50).lte(50),
		tax_lines: /*#__PURE__*/ z.array(InvoiceTaxLineDto),
		issued_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		issued_by_support: /*#__PURE__*/ z.boolean(),
		seller: /*#__PURE__*/ z
			.object({
				legal_name: /*#__PURE__*/ z.string(),
				display_name: /*#__PURE__*/ z.string(),
				street: /*#__PURE__*/ z.string(),
				city: /*#__PURE__*/ z.string(),
				district: /*#__PURE__*/ z.string(),
				pincode: /*#__PURE__*/ z.string(),
				state_code: /*#__PURE__*/ z.string(),
				gstin: /*#__PURE__*/ z.string(),
				pan: /*#__PURE__*/ z.string(),
				phone: /*#__PURE__*/ z.string(),
				email: /*#__PURE__*/ z.string(),
				website: /*#__PURE__*/ z.string(),
				logo_file_id: /*#__PURE__*/ z.string(),
				signature_file_id: /*#__PURE__*/ z.string(),
				signatory_name: /*#__PURE__*/ z.string(),
				signatory_title: /*#__PURE__*/ z.string(),
				licences: /*#__PURE__*/ z.array(
					/*#__PURE__*/ z
						.object({
							forms: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
							number: /*#__PURE__*/ z.string(),
							valid_to: /*#__PURE__*/ z.string()
						})
						.passthrough()
				)
			})
			.passthrough(),
		payment_details: /*#__PURE__*/ z
			.object({
				bank: /*#__PURE__*/ z.union([
					/*#__PURE__*/ z
						.object({
							name: /*#__PURE__*/ z.string(),
							bank: /*#__PURE__*/ z.string(),
							branch: /*#__PURE__*/ z.string(),
							ifsc: /*#__PURE__*/ z.string(),
							account_number: /*#__PURE__*/ z.string()
						})
						.passthrough(),
					/*#__PURE__*/ z.null()
				]),
				upi_id: /*#__PURE__*/ z.string(),
				show_upi_qr: /*#__PURE__*/ z.boolean()
			})
			.passthrough(),
		terms: /*#__PURE__*/ z
			.object({
				invoice_terms: /*#__PURE__*/ z.string(),
				declaration: /*#__PURE__*/ z.string(),
				jurisdiction: /*#__PURE__*/ z.string()
			})
			.passthrough(),
		due_on: /*#__PURE__*/ z.string(),
		terms_days: /*#__PURE__*/ z.number().int().gte(0).lte(365),
		amount_in_words: /*#__PURE__*/ z.string(),
		credit_notes: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					id: /*#__PURE__*/ z.string().uuid(),
					number: /*#__PURE__*/ z.string(),
					kind: /*#__PURE__*/ z.string(),
					total_paise: /*#__PURE__*/ z.number().int(),
					issued_at: /*#__PURE__*/ z.string().datetime({ offset: true })
				})
				.passthrough()
		)
	})
	.passthrough();
