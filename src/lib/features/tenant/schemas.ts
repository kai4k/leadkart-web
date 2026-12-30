import { z } from 'zod';
import {
	AdminAddressDto,
	PasswordPolicyDto,
	TenantDto,
	type AddDrugLicenceRequest,
	CreatedDrugLicenceResponse,
	DrugLicenceDto,
	DrugLicenceListResponse
} from '#lib/api/generated/contract/tenants.ts';
import { requiredText } from '#lib/api/form-field-rules.ts';
import { checkDrugLicence, tidyDrugLicence } from '#lib/utils/indian-formats.ts';

/**
 * Tenant feature Zod schemas — used for both API response validation
 * (boundary check) AND client-side form validation (sveltekit-superforms
 * source-of-truth in commits 5+).
 *
 * Shape-level validation only at this layer (Commit 1). Domain-format
 * checks (Indian GST regex, IANA tz, ISO 4217 currency) layer in when
 * the corresponding forms land — putting them here now would tightly
 * couple the gateway to UI concerns the gateway shouldn't own.
 *
 * snake_case field names mirror the leadkart-go wire shape
 * (`internal/identity/ports/dto.go`).
 */

export const adminAddressSchema = AdminAddressDto;

export const passwordPolicySchema = PasswordPolicyDto;

/** The minimum password length a tenant may require: the contract's own bounds (Go: 8 to 128), never a copy. */
export const PASSWORD_MIN_LENGTH_FLOOR = PasswordPolicyDto.shape.min_length.minValue ?? 8;
export const PASSWORD_MIN_LENGTH_CEILING = PasswordPolicyDto.shape.min_length.maxValue ?? 128;

/**
 * Tenant lifecycle status: the generated enum is Go's own
 * (`pending | active | suspended`).
 */
export const tenantStatusSchema = TenantDto.shape.status;
export type TenantStatus = z.output<typeof tenantStatusSchema>;

export const tenantSchema = TenantDto;

export const updateTenantProfileSchema = z.object({
	legal_name: requiredText(200, 'form.errors.legalNameRequired'),
	display_name: requiredText(200, 'form.errors.displayNameRequired')
});

export const updateTenantStatutorySchema = z.object({
	gst_number: z.string(),
	pan_number: z.string()
});

export const updateTenantAdminContactSchema = z.object({
	phone: z.string(),
	address: adminAddressSchema
});

export const updateTenantSettingsSchema = z.object({
	password_policy: passwordPolicySchema
});

export const updateTenantDisplayPreferencesSchema = z.object({
	locale: z.string(),
	time_zone: z.string(),
	date_format: z.string(),
	currency: z.string()
});

export type TenantValidated = z.output<typeof tenantSchema>;
export type UpdateTenantProfileInput = z.input<typeof updateTenantProfileSchema>;
export type UpdateTenantStatutoryInput = z.input<typeof updateTenantStatutorySchema>;
export type UpdateTenantAdminContactInput = z.input<typeof updateTenantAdminContactSchema>;
export type UpdateTenantSettingsInput = z.input<typeof updateTenantSettingsSchema>;
export type UpdateTenantDisplayPreferencesInput = z.input<
	typeof updateTenantDisplayPreferencesSchema
>;

/** The company's drug licences (`/tenants/{tenantId}/drug-licences`): each with its forms and validity; never deleted. */
export const drugLicenceSchema = DrugLicenceDto;
export type DrugLicence = z.output<typeof DrugLicenceDto>;
export const drugLicenceListSchema = DrugLicenceListResponse;
export const createdDrugLicenceSchema = CreatedDrugLicenceResponse;
export type DrugLicenceBody = z.input<typeof AddDrugLicenceRequest>;

/** The forms a drug licence is granted on (Go's `druglicence.Forms`). */
export const DRUG_LICENCE_FORMS = [
	'20B',
	'21B',
	'20C',
	'21C',
	'20D',
	'21D',
	'20G',
	'21G',
	'25',
	'28'
] as const;

export const drugLicenceFormSchema = z
	.object({
		forms: z.array(z.string()).min(1, 'form.required'),
		number: z
			.string()
			.transform(tidyDrugLicence)
			.superRefine((v, ctx) => {
				if (v === '') ctx.addIssue({ code: 'custom', message: 'form.required' });
				else if (checkDrugLicence(v))
					ctx.addIssue({ code: 'custom', message: 'form.errors.drugLicenceInvalid' });
			}),
		issuing_state_code: requiredText(10),
		valid_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'form.required'),
		valid_to: z.string().optional()
	})
	.refine((v) => !v.valid_to || v.valid_to >= v.valid_from, {
		path: ['valid_to'],
		message: 'form.errors.beforeValidFrom'
	});
