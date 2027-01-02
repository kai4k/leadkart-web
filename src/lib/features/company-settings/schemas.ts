/**
 * The company commerce policy (ADR 0070), from the generated Go contract: no hand-written copy of a
 * DTO shape lives here. `version` is the optimistic-concurrency token a save sends back.
 */
import { z } from 'zod';
import { reasonField, requiredText } from '#lib/api/form-field-rules.ts';
import {
	BankAccountDto,
	type BankAccountRequest,
	ListBankAccountsResponse,
	CompanySettingsDto,
	CompanyGstRateChangedDto,
	DocumentSettingsDto,
	type SaveDocumentSettingsRequest,
	type CompanyGstRateDto,
	type CreateCompanyGstRateRequest,
	ListCompanyGstRatesResponse,
	type PatchCompanyGstRateRequest,
	type CompanyCommercePolicy,
	type CompanySettingOption,
	CompanyScheduleClassesDto,
	type CompanyScheduleClassDto,
	type PatchCompanySettingsRequest
} from '#lib/api/generated/contract/company.ts';

export const companySettingsSchema = CompanySettingsDto;

/** The company's bank accounts (where cheques are deposited). The account number is write-only: only its last four digits come back. */
export const bankAccountSchema = BankAccountDto;
export type BankAccount = z.output<typeof BankAccountDto>;
export const listBankAccountsSchema = ListBankAccountsResponse;
export type BankAccountBody = z.input<typeof BankAccountRequest>;

/** The form: IFSC and account number as typed. */
export const bankAccountFormSchema = z.object({
	name: z.string().trim().min(1, 'form.required').max(100),
	bank: z.string().trim().min(1, 'form.required').max(100),
	branch: z.string().trim().max(100).optional(),
	ifsc: z.string().regex(/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/, 'form.errors.ifsc'),
	account_number: z.string().regex(/^[0-9]{6,20}$/, 'form.errors.accountNumber')
});

/**
 * The company's GST rates (`/company/gst-rates`): each a GST 2.0 slab the company confirmed by name, never deleted, only
 * deactivated. `policy_version` is the policy the list was read at; a write answers the rate and the version it moved to.
 */
export type GstRate = z.output<typeof CompanyGstRateDto>;
export const listGstRatesSchema = ListCompanyGstRatesResponse;
export type GstRateList = z.output<typeof ListCompanyGstRatesResponse>;
export const gstRateChangedSchema = CompanyGstRateChangedDto;
export type GstRateChanged = z.output<typeof CompanyGstRateChangedDto>;
export type GstRateBody = z.input<typeof CreateCompanyGstRateRequest>;
export type GstRatePatch = z.input<typeof PatchCompanyGstRateRequest>;
export type GstSlab = GstRateBody['rate_bps'];

/** The GST 2.0 slabs in basis points, as the add form's select holds them (text). */
export const GST_SLAB_VALUES: readonly string[] = ['0', '500', '1800', '4000'];

/** The add form: the slab as the select holds it, the confirmation (who, and on which day) and the reason. */
export const gstRateFormSchema = z.object({
	rate_bps: z.string().refine((v) => GST_SLAB_VALUES.includes(v), 'form.required'),
	label: requiredText(40),
	confirmed_by: requiredText(120),
	confirmed_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'form.required'),
	reason: reasonField
});
export type GstRateForm = z.output<typeof gstRateFormSchema>;

/**
 * The company's drug schedule classes (`/company/drug-schedule-classes`): the names a product's drug schedule is picked
 * from, never deleted, only deactivated. Adding and renaming take the same form, and Go asks a reason for every write.
 */
export type ScheduleClass = z.output<typeof CompanyScheduleClassDto>;
export const listScheduleClassesSchema = CompanyScheduleClassesDto;
/** The prescription schedules the law knows; a class that stands for one is what makes a sale need a prescription. */
export const PRESCRIPTION_SCHEDULES = [
	{ value: '', label: 'None' },
	{ value: 'schedule_h', label: 'Schedule H' },
	{ value: 'schedule_h1', label: 'Schedule H1' },
	{ value: 'schedule_x', label: 'Schedule X' }
];
export const scheduleClassFormSchema = z.object({
	label: requiredText(40),
	prescription_schedule: z.string(),
	reason: reasonField
});
export type ScheduleClassBody = z.output<typeof scheduleClassFormSchema>;

export type CompanySettings = z.output<typeof CompanySettingsDto>;
export type CompanyPolicy = z.output<typeof CompanyCommercePolicy>;
export type CompanySettingOptionDto = z.output<typeof CompanySettingOption>;
export type PatchCompanySettings = z.output<typeof PatchCompanySettingsRequest>;

export const documentSettingsSchema = DocumentSettingsDto;
export type DocumentSettings = z.output<typeof DocumentSettingsDto>;
export type SaveDocumentSettings = z.input<typeof SaveDocumentSettingsRequest>;
