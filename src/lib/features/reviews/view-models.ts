import type { StatusRow } from '#lib/components/data/status-row.ts';
import { formatCount, formatPeriodLong } from '#lib/utils/format.ts';
import { hours } from '#lib/utils/day-figures.ts';
import type { BoardRow, MonthSummary, Review } from './schemas';

const STATES: Record<
	string,
	{ label: string; variant: 'neutral' | 'warning' | 'success' | 'danger' }
> = {
	none: { label: 'Not started', variant: 'neutral' },
	draft: { label: 'Draft', variant: 'neutral' },
	shared: { label: 'Shared', variant: 'warning' },
	acknowledged: { label: 'Acknowledged', variant: 'success' }
};

export const reviewState = (state: string) =>
	STATES[state] ?? { label: state, variant: 'neutral' as const };

export const RATINGS = [
	'Needs support',
	'Developing',
	'Meets expectations',
	'Strong',
	'Outstanding'
].map((label, i) => ({ value: String(i + 1), label: `${i + 1} · ${label}` }));

export const ratingLabel = (rating: number | null | undefined): string =>
	RATINGS[(rating ?? 0) - 1]?.label ?? '';

export function boardRow(r: BoardRow): StatusRow {
	const state = reviewState(r.state);
	return {
		id: r.member.id,
		title: r.member.name,
		sub: [r.member.designation, r.member.department].filter(Boolean).join(' · '),
		meta: ratingLabel(r.rating),
		stateLabel: state.label,
		stateVariant: state.variant
	};
}

export function myReviewRow(r: Review): StatusRow {
	const state = reviewState(r.state);
	return {
		id: r.id,
		title: formatPeriodLong(r.month),
		sub: r.reviewer_name,
		meta: ratingLabel(r.rating),
		stateLabel: state.label,
		stateVariant: state.variant
	};
}

export const summaryItems = ({ attendance, reports }: MonthSummary) => [
	{ label: 'Days present', value: formatCount(attendance.present) },
	{ label: 'Days late', value: formatCount(attendance.late) },
	{ label: 'Half days', value: formatCount(attendance.half_days) },
	{ label: 'Days absent', value: formatCount(attendance.absent) },
	{ label: 'Leave days', value: String(attendance.leave_days) },
	{ label: 'Hours worked', value: hours(attendance.worked_minutes) },
	{ label: 'Reports approved', value: formatCount(reports.approved) },
	{ label: 'Reports waiting', value: formatCount(reports.submitted) },
	{ label: 'Reports sent back', value: formatCount(reports.returned) },
	{ label: 'Reports missing', value: formatCount(reports.missing) }
];
