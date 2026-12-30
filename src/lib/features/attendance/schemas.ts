/** Attendance corrections, registers and sign-ins, from the generated Go contract; the form rules are what Go refuses. */
import { z } from 'zod';
import { requiredText } from '#lib/api/form-field-rules.ts';
import {
	CorrectionDto,
	DayRegisterResponse,
	type DayRegisterRowDto,
	ListCorrectionsResponse,
	ListSignInsResponse,
	MonthRegisterResponse,
	type MonthRowDto,
	type RequestCorrectionRequest,
	type SignInDto
} from '#lib/api/generated/contract/people.ts';

export const correctionSchema = CorrectionDto;
export const correctionListSchema = ListCorrectionsResponse;
export const dayRegisterSchema = DayRegisterResponse;
export const monthRegisterSchema = MonthRegisterResponse;
export const signInListSchema = ListSignInsResponse;

export type Correction = z.output<typeof CorrectionDto>;
export type CorrectionBody = z.input<typeof RequestCorrectionRequest>;
export type CorrectionBox = 'mine' | 'to_decide' | 'all';
export type DayRow = z.output<typeof DayRegisterRowDto>;
export type DaySummary = z.output<typeof DayRegisterResponse>['summary'];
export type MonthRow = z.output<typeof MonthRowDto>;
export type MonthSummary = z.output<typeof MonthRegisterResponse>['summary'];
export type MonthBox = 'mine' | 'all';
export type SignIn = z.output<typeof SignInDto>;

const clock = z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/, 'form.invalid');

export const correctionFormSchema = z
	.object({
		business_date: z.string().min(1, 'form.required'),
		start: clock,
		end: clock,
		reason: requiredText(500)
	})
	.refine((v) => v.start || v.end, { path: ['start'], message: 'form.required' });
