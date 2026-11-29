/**
 * The company commerce policy (ADR 0070), from the generated Go contract: no hand-written copy of a
 * DTO shape lives here. `version` is the optimistic-concurrency token a save sends back.
 */
import type { z } from 'zod';
import {
	CompanySettingsDto,
	type CompanyCommercePolicy,
	type CompanySettingOption,
	type PatchCompanySettingsRequest
} from '#lib/api/generated/index.ts';

export const companySettingsSchema = CompanySettingsDto;

export type CompanySettings = z.output<typeof CompanySettingsDto>;
export type CompanyPolicy = z.output<typeof CompanyCommercePolicy>;
export type CompanySettingOptionDto = z.output<typeof CompanySettingOption>;
export type PatchCompanySettings = z.output<typeof PatchCompanySettingsRequest>;
