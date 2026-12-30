/**
 * Pure wording of the Home lists: each row Go sent (structured fields only) becomes the title, sub-line, chip and
 * amount the card draws. No sentence comes from Go: the words live in `home.*` of the locale, and `t` is the
 * translator the caller passes (so this stays a pure module the tests drive with a stub).
 */
import type { AppKey } from '#lib/config/nav.ts';
import type { HomeDrill } from './home-drill-links.ts';
import type { HomeLinkKey } from './app-links.ts';
import { leadStageLabel, orderStateLabel } from '#lib/utils/wire-labels.ts';
import {
	formatClock,
	formatDate,
	formatMoneyWhole,
	formatMonthShort,
	parseApiDate,
	relativeTime
} from '#lib/utils/format.ts';
import type { HomeWidgets, Row, RowFlag, Subject } from './schemas.ts';
import type { MyReminderRow } from './view-models.ts';

export type Translate = (key: string, values?: Record<string, string | number>) => string;
export type Tone = 'warning' | 'danger' | 'neutral';

/** Adapts svelte-i18n's `$_` (`(id, { values })`) to the `(key, values)` shape these pure modules take. */
export function translator(
	format: (key: string, options?: { values: Record<string, string | number> }) => string
): Translate {
	return (key, values) => format(key, values ? { values } : undefined);
}

export interface RowView {
	readonly id: string;
	/** The app pebble in front of the row, when the row belongs to one. */
	readonly app?: AppKey;
	/** The person a row is about (a monogram stands in front instead of an app pebble). */
	readonly person?: string;
	readonly title: string;
	readonly sub?: string;
	readonly chip?: { readonly tone: Tone; readonly label: string };
	readonly amount?: string;
	/** When it happened, for an activity line ("44 minutes ago"). */
	readonly meta?: string;
	/** Where the row leads when that is not its app's entry (the approver's queue), under `path` when it has one. */
	readonly to?: HomeLinkKey;
	/** The record under the row's destination the row opens (a lead's id, a request's id), when it opens one. */
	readonly path?: string;
	/** The list behind the row's figure: where the row leads instead of `to` / `app`. */
	readonly drill?: HomeDrill;
}

/** Overdue, late and expired are at risk (red); the rest need attention (amber). Never an app colour. */
const FLAG_TONE: Record<RowFlag, Tone> = {
	overdue: 'danger',
	late: 'danger',
	expired: 'danger',
	expiring: 'warning',
	over_24h: 'warning',
	held: 'warning',
	low: 'warning'
};

export function flagChip(
	flag: RowFlag | null | undefined,
	days: number | undefined,
	t: Translate
): RowView['chip'] {
	if (!flag) return undefined;
	const label =
		flag === 'expiring' && days !== undefined
			? t('home.flag.expiringDays', { days })
			: t('home.flag.label', { flag });
	return { tone: FLAG_TONE[flag], label };
}

/** "2 hrs" / "35 min": how long something has waited. */
export function waited(minutes: number, t: Translate): string {
	return minutes >= 60
		? t('home.units.hours', { n: Math.round(minutes / 60) })
		: t('home.units.minutes', { n: minutes });
}

const values = (s: Subject, extra: Record<string, string | number> = {}) => ({
	name: s.name ?? '',
	ref: s.ref ?? '',
	place: s.place ?? '',
	time: formatClock(s.at),
	days: s.days ?? 0,
	product: s.product ?? '',
	batch: s.batch ?? '',
	boxes: s.boxes ?? 0,
	carrier: s.carrier ?? '',
	n: s.items ?? 1,
	...extra
});

/** The app a "Today" line belongs to (its pebble). */
const TODAY_APP: Record<string, AppKey> = {
	follow_ups_to_call: 'leads',
	orders_to_pack: 'orders',
	parcels_need_note: 'dispatch',
	overdue_to_collect: 'payments',
	batch_expiring: 'stock',
	permission_requests: 'team',
	discount_requests: 'orders',
	write_off_requests: 'payments',
	late_deliveries: 'dispatch',
	orders_wait_for_invoice: 'orders',
	batches_held: 'stock',
	invoices_to_raise: 'orders',
	reminders_to_send: 'payments',
	targets_to_set: 'reports',
	cheques_to_deposit: 'payments',
	cheque_notices_due: 'payments',
	cheques_bounced: 'payments',
	leave_requests_to_decide: 'team',
	attendance_corrections_to_decide: 'team',
	daily_reports_to_review: 'team',
	tasks_to_review: 'tasks'
};

/**
 * Where a "Today" line leads when it is not to its app's entry: a request is decided in its section of the
 * Approvals app's queue, one line per kind (each with its own count); a payments line opens its set of the
 * Payments app.
 */
const TODAY_TO: Partial<Record<string, HomeLinkKey>> = {
	permission_requests: 'approvals',
	discount_requests: 'discountApprovals',
	write_off_requests: 'writeOffApprovals',
	overdue_to_collect: 'overdueInvoices',
	cheques_to_deposit: 'chequesToDeposit',
	cheque_notices_due: 'chequesBounced',
	cheques_bounced: 'chequesBounced',
	leave_requests_to_decide: 'leaveToApprove',
	attendance_corrections_to_decide: 'correctionsToDecide',
	daily_reports_to_review: 'reportsToReview',
	tasks_to_review: 'tasksToReview'
};

/** One "Today" line. A kind the web has no words for is dropped by the caller (`undefined`), never shown raw. */
export function todayRow(row: Row, t: Translate): RowView | undefined {
	const known = row.kind in TODAY_APP;
	if (!known) return undefined;
	const s = row.subject;
	const at = parseApiDate(s.at);
	const v = values(s, {
		amount: formatMoneyWhole(row.amount_paise),
		waited: s.minutes === undefined ? '' : waited(s.minutes, t),
		month: at ? formatMonthShort(at) : ''
	});
	return {
		id: row.id,
		app: TODAY_APP[row.kind],
		to: TODAY_TO[row.kind],
		title: t('home.today.line.title', { ...v, kind: row.kind }),
		sub: t('home.today.line.sub', { ...v, kind: row.kind }),
		chip: flagChip(row.flag, s.days, t)
	};
}

/** One stock alert: a batch to send first, an expired one, a low product, a held batch. */
export function stockAlertRow(row: Row, t: Translate): RowView | undefined {
	if (!['batch_expiring', 'batch_expired', 'low_stock', 'batch_held'].includes(row.kind)) {
		return undefined;
	}
	const s = row.subject;
	const v = values(s, { reorder: s.items ?? 0 });
	return {
		id: row.id,
		title: t('home.stock.line.title', { ...v, kind: row.kind }),
		sub: t('home.stock.line.sub', { ...v, kind: row.kind }),
		chip: flagChip(row.flag, s.days, t)
	};
}

type Widget<K extends keyof HomeWidgets> = NonNullable<HomeWidgets[K]>;

/** Where each kind of request is decided: its section of the Approvals app's queue. */
const APPROVAL_TO: Record<string, HomeLinkKey> = {
	permission: 'approvals',
	discount_override: 'discountApprovals',
	write_off: 'writeOffApprovals',
	email_change: 'emailChangeApprovals'
};

/**
 * One request waiting for the caller: a permission request, a discount above the requester's limit (`8% asked,
 * limit 5% · QT-0935`), a write-off (`₹450 · SO-1042`) or a member's sign-in email change. The row opens the request
 * in its queue.
 */
export function approvalRow(item: Widget<'approvals'>['items'][number], t: Translate): RowView {
	const values = {
		name: item.requester_name,
		kind: item.kind,
		ref: item.ref ?? '',
		detail: item.detail_pct === undefined ? '' : `${item.detail_pct.toLocaleString('en-IN')}%`,
		limit: item.limit_pct === undefined ? '' : `${item.limit_pct.toLocaleString('en-IN')}%`,
		amount: item.amount_paise === undefined ? '' : formatMoneyWhole(item.amount_paise)
	};
	return {
		id: item.id,
		person: item.requester_name,
		// the request itself, in the approver's queue of its kind (a request id may stand in the URL)
		to: APPROVAL_TO[item.kind] ?? 'approvals',
		path: item.id,
		title: t('home.approvals.line.title', values),
		sub: t('home.approvals.line.sub', values)
	};
}

export function followUpRow(item: Widget<'follow_ups'>['items'][number], t: Translate): RowView {
	return {
		id: item.id,
		title: item.name,
		sub: t('home.followUps.sub', {
			when: formatClock(item.at),
			stage: leadStageLabel(item.stage)
		}),
		chip:
			item.temperature === 'hot' ? { tone: 'danger', label: t('home.followUps.hot') } : undefined
	};
}

export function myOrderRow(item: Widget<'my_orders'>['items'][number], t: Translate): RowView {
	return {
		id: item.id,
		title: item.name,
		sub: t('home.myOrders.sub', { ref: item.ref, amount: formatMoneyWhole(item.total_paise) }),
		chip: { tone: 'neutral', label: orderStateLabel(item.state) }
	};
}

export function invoiceToRaiseRow(
	item: Widget<'invoices_to_raise'>['items'][number],
	t: Translate
): RowView {
	return {
		id: item.id,
		title: item.name,
		sub: t('home.invoices.sub', { ref: item.ref, place: item.place ?? '', n: item.items }),
		chip: flagChip(item.flag, undefined, t),
		amount: formatMoneyWhole(item.amount_paise)
	};
}

export function reminderRow(
	item: Widget<'payment_reminders'>['items'][number],
	t: Translate
): RowView {
	return {
		id: item.id,
		title: item.name,
		sub: t('home.reminders.sub', { ref: item.ref, due: formatDate(item.due) }),
		chip: { tone: 'danger', label: t('home.flag.daysLate', { days: item.days }) },
		amount: formatMoneyWhole(item.amount_paise)
	};
}

export function roadRow(item: Widget<'on_the_road'>['items'][number], t: Translate): RowView {
	return {
		id: item.id,
		title: item.city,
		// the docket number (`ref`, optional until the carrier gives one), never the note's uuid
		sub: t('home.onTheRoad.sub', {
			hasRef: item.ref ? 'yes' : 'no',
			ref: item.ref ?? '',
			name: item.name
		}),
		chip:
			item.late_days > 0
				? { tone: 'danger', label: t('home.flag.lateDays', { days: item.late_days }) }
				: undefined
	};
}

export function activityRow(
	item: Widget<'recent_activity'>['items'][number],
	t: Translate
): RowView | undefined {
	// Go sends one kind of activity today: a payment received.
	if (item.kind !== 'payment_received') return undefined;
	const v = values(item.subject, { amount: formatMoneyWhole(item.amount_paise) });
	return {
		id: item.id,
		title: t('home.activity.line.title', v),
		sub: t('home.activity.line.sub', v),
		meta: relativeTime(item.at)
	};
}

/**
 * One of the reminders that remind me (Home's own read of `?responsible=me`, shaped by `myReminderRows`): its
 * kind and note, when it is due, and its lead (the row opens it). A leaver's reminder held for me as their manager
 * says so; an overdue one says so in words.
 */
export function myReminderRow(r: MyReminderRow, t: Translate): RowView {
	return {
		id: r.id,
		app: 'leads',
		path: r.leadId,
		title: r.notes ? `${r.kind} · ${r.notes}` : r.kind,
		// when it is due under the title (a narrow card keeps the title whole), and whose it was
		sub: r.standingIn
			? `${relativeTime(r.dueAt)} · ${t('home.myReminders.held')}`
			: relativeTime(r.dueAt),
		chip: r.overdue ? { tone: 'danger', label: t('home.myReminders.overdue') } : undefined
	};
}
