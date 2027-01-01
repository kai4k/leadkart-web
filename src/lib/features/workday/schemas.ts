/** Workday rules and holidays, from the generated Go contract; the form rules are what Go refuses. */
import { z } from 'zod';
import { requiredText } from '#lib/api/form-field-rules.ts';
import {
	type CreateHolidayRequest,
	type HolidayDto,
	ListHolidaysResponse,
	type PatchWorkdayPolicyRequest,
	WorkdayPolicyDto
} from '#lib/api/generated/contract/people.ts';

export const workdayPolicySchema = WorkdayPolicyDto;
export type WorkdayPolicy = z.output<typeof WorkdayPolicyDto>;
export type PatchWorkdayPolicy = z.input<typeof PatchWorkdayPolicyRequest>;
export const holidayListSchema = ListHolidaysResponse;
export type HolidayList = z.output<typeof ListHolidaysResponse>;
export type Holiday = z.output<typeof HolidayDto>;
export type HolidayBody = z.input<typeof CreateHolidayRequest>;

const minutes = (max: number) =>
	z
		.string()
		.regex(/^\d+$/, 'form.required')
		.refine((v) => Number(v) <= max, 'form.tooLong');

export const rulesFormSchema = z.object({
	// the version the fields were seeded from: Go refuses the save (409) when the rules moved on
	version: z.number(),
	work_start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'form.required'),
	late_grace_minutes: minutes(1439),
	half_day_min_minutes: minutes(1439),
	full_day_min_minutes: minutes(1439),
	leave_year_start_month: z.string().regex(/^([1-9]|1[0-2])$/, 'form.required'),
	weekly_off_weekdays: z.array(z.string()),
	saturday_off_weeks: z.array(z.string())
});
export type RulesForm = z.input<typeof rulesFormSchema>;

export const holidayFormSchema = z.object({
	on_date: z.string().min(1, 'form.required'),
	name: requiredText(120),
	kind: z.enum(['public', 'optional'])
});

export const renameFormSchema = z.object({ name: requiredText(120) });
