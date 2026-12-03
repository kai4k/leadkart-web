/**
 * The company commerce policy (ADR 0070), from the generated Go contract: no hand-written copy of a
 * DTO shape lives here. `version` is the optimistic-concurrency token a save sends back.
 */
import { z } from 'zod';
import {
	BankAccountDto,
	type BankAccountRequest,
	ListBankAccountsResponse,
	CompanySettingsDto,
	type CompanyCommercePolicy,
	type CompanySettingOption,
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

export type CompanySettings = z.output<typeof CompanySettingsDto>;
export type CompanyPolicy = z.output<typeof CompanyCommercePolicy>;
export type CompanySettingOptionDto = z.output<typeof CompanySettingOption>;
export type PatchCompanySettings = z.output<typeof PatchCompanySettingsRequest>;
