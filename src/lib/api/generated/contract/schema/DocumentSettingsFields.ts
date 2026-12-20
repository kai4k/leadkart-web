/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DocumentSettingsFields` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const DocumentSettingsFields = /*#__PURE__*/ z
	.object({
		logo_file_id: /*#__PURE__*/ z.string(),
		signature_file_id: /*#__PURE__*/ z.string(),
		phone: /*#__PURE__*/ z.string(),
		email: /*#__PURE__*/ z.string().max(254),
		website: /*#__PURE__*/ z.string().max(200),
		signatory_name: /*#__PURE__*/ z.string().max(100),
		signatory_title: /*#__PURE__*/ z.string().max(60),
		print_bank_account_id: /*#__PURE__*/ z.string(),
		upi_id: /*#__PURE__*/ z.string().max(255),
		show_upi_qr: /*#__PURE__*/ z.boolean(),
		invoice_terms: /*#__PURE__*/ z.string().max(2000),
		declaration: /*#__PURE__*/ z.string().max(1000),
		jurisdiction: /*#__PURE__*/ z.string().max(100),
		copy_labels: /*#__PURE__*/ z.record(
			/*#__PURE__*/ z.string(),
			/*#__PURE__*/ z.array(/*#__PURE__*/ z.string().max(40)).max(3)
		)
	})
	.partial()
	.passthrough();
