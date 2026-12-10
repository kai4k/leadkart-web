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
		id: z.string().uuid(),
		version: z.number().int().gte(0),
		slug: z.string(),
		legal_name: z.string(),
		display_name: z.string(),
		status: z.enum(['pending', 'active', 'suspended']),
		created_at: z.string().datetime({ offset: true }),
		activated_at: z.string().datetime({ offset: true }).optional(),
		suspended_at: z.string().datetime({ offset: true }).optional(),
		gst_number: z.string().optional(),
		pan_number: z.string().optional(),
		drug_licence_number: z.string().optional(),
		admin_phone: z.string().optional(),
		admin_address: AdminAddressDto,
		password_policy: PasswordPolicyDto,
		locale: z.string().optional(),
		time_zone: z.string().optional(),
		date_format: z.string().optional(),
		currency: z.string().optional(),
		missing_fields: z.array(MissingFieldGap),
		incomplete: z.boolean()
	})
	.passthrough();
