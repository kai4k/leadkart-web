/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TenantDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { AdminAddressDto } from './AdminAddressDto';
import { MissingFieldGap } from './MissingFieldGap';
import { PasswordPolicyDto } from './PasswordPolicyDto';

export const TenantDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		version: /*#__PURE__*/ z.number().int().gte(0),
		slug: /*#__PURE__*/ z.string(),
		legal_name: /*#__PURE__*/ z.string(),
		display_name: /*#__PURE__*/ z.string(),
		status: /*#__PURE__*/ z.enum(['pending', 'active', 'suspended']),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		activated_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		suspended_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		gst_number: /*#__PURE__*/ z.string().optional(),
		pan_number: /*#__PURE__*/ z.string().optional(),
		drug_licence_number: /*#__PURE__*/ z.string().optional(),
		admin_phone: /*#__PURE__*/ z.string().optional(),
		admin_address: AdminAddressDto,
		password_policy: PasswordPolicyDto,
		locale: /*#__PURE__*/ z.string().optional(),
		time_zone: /*#__PURE__*/ z.string().optional(),
		date_format: /*#__PURE__*/ z.string().optional(),
		currency: /*#__PURE__*/ z.string().optional(),
		missing_fields: /*#__PURE__*/ z.array(MissingFieldGap),
		incomplete: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
