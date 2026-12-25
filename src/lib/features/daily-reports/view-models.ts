import type { StatusRow } from '#lib/components/data/status-row.ts';
import { countItems, reportState } from '#lib/utils/day-figures.ts';
import { formatDate, formatDateTime } from '#lib/utils/format.ts';
import type { Report, ReportBox } from './schemas';

/** A draft and a sent-back report are still the writer's to change and submit. */
export const editable = (r: Pick<Report, 'state'>): boolean =>
	r.state === 'draft' || r.state === 'returned';

export function reportRow(r: Report, box: ReportBox): StatusRow {
	const state = reportState(r.state);
	const date = formatDate(r.business_date);
	return {
		id: r.id,
		title: box === 'mine' ? date : r.member_name,
		sub: box === 'mine' ? r.notes : date,
		meta: r.submitted_at ? formatDateTime(r.submitted_at) : '',
		stateLabel: state.label,
		stateVariant: state.variant
	};
}

export { countItems, reportState };
