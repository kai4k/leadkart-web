/** The one report envelope Go sends for every report (ADR 0092): the generated contract, with its row refs widened. */
import { z } from 'zod';
import { Report } from '#lib/api/generated/contract/orders.ts';

// TODO(go-contract: REP-1): Go also sends product, batch and supplier refs, which its ReportRef enum omits.
const ref = z.object({
	kind: z.enum(['order', 'bill', 'debit_note', 'product', 'batch', 'supplier']),
	id: z.string()
});
export const reportSchema = Report.extend({
	rows: z.array(z.object({ ref }).partial().passthrough())
});
export type ReportDto = z.output<typeof reportSchema>;
export type ReportColumnDto = ReportDto['columns'][number];
export type ReportRefDto = NonNullable<ReportDto['rows'][number]['ref']>;
