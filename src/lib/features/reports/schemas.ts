/** The one report envelope Go sends for every report (ADR 0092): the generated contract, unchanged. */
import type { z } from 'zod';
import { Report } from '#lib/api/generated/contract/orders.ts';

export const reportSchema = Report;
export type ReportDto = z.output<typeof reportSchema>;
export type ReportColumnDto = ReportDto['columns'][number];
export type ReportRefDto = NonNullable<ReportDto['rows'][number]['ref']>;
