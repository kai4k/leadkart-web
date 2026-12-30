import type { StatusRow } from '#lib/components/data/status-row.ts';
import { businessDay } from '#lib/utils/business-time.ts';
import { formatDate } from '#lib/utils/format.ts';
import { defineStatusMap } from '#lib/utils/status-badge-map.ts';
import type {
	ApplyBody,
	ApplyForm,
	Balance,
	LeaveBox,
	LeaveRequest,
	LeaveType,
	LeaveTypeBody,
	TypeForm
} from './schemas';

export const leaveState = defineStatusMap<LeaveRequest['state']>({
	pending: { label: 'Waiting', variant: 'warning' },
	approved: { label: 'Approved', variant: 'success' },
	rejected: { label: 'Rejected', variant: 'danger' },
	cancelled: { label: 'Cancelled', variant: 'neutral' }
});

/** Go counts leave in half days: 25 is "12½". */
export function days(halfDays: number): string {
	const size = Math.abs(halfDays);
	const whole = Math.floor(size / 2);
	const half = size % 2 ? '½' : '';
	return `${halfDays < 0 ? '−' : ''}${whole || !half ? whole : ''}${half}`;
}

export const dayLabel = (halfDays: number): string =>
	`${days(halfDays)} ${halfDays === 1 || halfDays === 2 ? 'day' : 'days'}`;

export const period = (
	r: Pick<LeaveRequest, 'from_date' | 'to_date' | 'from_half' | 'to_half'>
): string => {
	const from = `${formatDate(r.from_date)}${r.from_half === 'second_half' ? ' (afternoon)' : ''}`;
	const to = `${formatDate(r.to_date)}${r.to_half === 'first_half' ? ' (morning)' : ''}`;
	if (r.from_date !== r.to_date) return `${from} – ${to}`;
	return r.to_half === 'first_half' ? to : from;
};

export const typeName = (types: readonly LeaveType[], id: string): string =>
	types.find((t) => t.id === id)?.name ?? 'Leave';

export const requestRow = (
	r: LeaveRequest,
	box: LeaveBox,
	types: readonly LeaveType[]
): StatusRow => {
	const state = leaveState(r.state);
	const what = `${typeName(types, r.leave_type_id)} · ${dayLabel(r.half_days)}`;
	return {
		id: r.id,
		title: box === 'mine' ? period(r) : r.member_name,
		sub: box === 'mine' ? what : `${what} · ${period(r)}`,
		meta: '',
		stateLabel: state.label,
		stateVariant: state.variant
	};
};

/** Only the requester withdraws a pending request or leave not yet started; an approver cancels anyone else's. */
export function cancellable(
	r: Pick<LeaveRequest, 'state' | 'from_date' | 'membership_id'>,
	me: string | undefined,
	approves: boolean,
	now: Date
): 'own' | 'other' | null {
	const own = r.membership_id === me;
	if (own && r.state === 'pending') return 'own';
	if (r.state !== 'approved') return null;
	if (own) return r.from_date > businessDay(now) ? 'own' : null;
	return approves ? 'other' : null;
}

export const applyBody = (f: ApplyForm): ApplyBody => ({
	...f,
	reason: f.reason.trim() || undefined
});

export const balanceLine = (b: Balance): string =>
	[
		`${days(b.granted_half_days)} granted`,
		b.carried_half_days && `${days(b.carried_half_days)} carried in`,
		b.carried_out_half_days && `${days(b.carried_out_half_days)} carried out`,
		b.adjusted_half_days && `${days(b.adjusted_half_days)} adjusted`,
		`${days(b.taken_half_days)} taken`,
		b.pending_half_days && `${days(b.pending_half_days)} waiting`
	]
		.filter(Boolean)
		.join(' · ');

export const available = (b: Balance | undefined, type: LeaveType): string =>
	type.unlimited ? 'No limit' : `${dayLabel(b?.available_half_days ?? 0)} left`;

export const typeSummary = (t: LeaveType): string =>
	[
		t.code,
		t.paid ? 'Paid' : 'Unpaid',
		t.unlimited ? 'No limit' : `${dayLabel(t.yearly_quota_half_days)} a year`,
		t.carry_forward_max_half_days && `carries ${dayLabel(t.carry_forward_max_half_days)}`,
		t.half_day_allowed && 'half days'
	]
		.filter(Boolean)
		.join(' · ');

export const typeForm = (t: LeaveType | null): TypeForm => ({
	code: t?.code ?? '',
	name: t?.name ?? '',
	paid: t?.paid ?? true,
	unlimited: t?.unlimited ?? false,
	half_day_allowed: t?.half_day_allowed ?? true,
	quota_days: String((t?.yearly_quota_half_days ?? 0) / 2),
	carry_days: String((t?.carry_forward_max_half_days ?? 0) / 2)
});

/** A type without a limit has no quota to carry. */
export const typeBody = ({ quota_days, carry_days, ...f }: TypeForm): LeaveTypeBody => ({
	...f,
	code: f.code.trim(),
	name: f.name.trim(),
	yearly_quota_half_days: f.unlimited ? 0 : Number(quota_days) * 2,
	carry_forward_max_half_days: f.unlimited ? 0 : Number(carry_days) * 2
});
