/** Daily reports, from the generated Go contract; the form rules are what Go refuses. */
import { z } from 'zod';
import {
	CreatedReportResponse,
	DailyReportDto,
	ListReportsResponse,
	ReportTodayDto
} from '#lib/api/generated/contract/people.ts';

export const reportSchema = DailyReportDto;
export const reportListSchema = ListReportsResponse;
export const reportTodaySchema = ReportTodayDto;
export const createdReportSchema = CreatedReportResponse;

export type Report = z.output<typeof DailyReportDto>;
export type ReportBox = 'mine' | 'to_review' | 'all';

export const reportFormSchema = z.object({
	date: z.string().min(1, 'form.required'),
	notes: z.string().max(4000, 'form.tooLong'),
	plan: z.string().max(2000, 'form.tooLong')
});
export type ReportForm = z.input<typeof reportFormSchema>;
