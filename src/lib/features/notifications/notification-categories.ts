/**
 * What each notification category looks like and where it goes: ONE table, `CATEGORIES`, keyed by Go's category
 * (the generated enum). A new category from Go is one entry here (its icon, its label key in `en.json`, the kind the
 * inbox filters it under); `Record<
 * KnownCategory, ...>` makes the compiler ask for it the moment the contract is regenerated.
 *
 * Where a notice opens is Go's structured `target` ({ kind, id? }, INB-C2), mapped to this app's route by
 * `TARGET_LINKS`, the one table of kinds: Go never names this app's routes and the web never parses Go's source keys.
 * A kind with a record carries its id (a UUID, validated: it comes from the wire and is written into a path); a page
 * kind carries none. The one person-like id Go sends is a member's (`team_member`, owner decision 4 of 2026-12-08): it
 * never goes into a path (CLAUDE.md rule 10); `pane` hands it to Team as page state (`paneEntryState`), and the row
 * links to the Team list.
 *
 * A category this build has never heard of (Go ships one before the web does) is not an error: `categoryEntry`
 * answers the generic entry, so the notice still reads, with no link. A target kind this build does not know opens
 * nothing either.
 */
import { resolve } from '$app/paths';
import {
	AlarmClock,
	ArrowLeftRight,
	Ban,
	Bell,
	Boxes,
	Calendar,
	CircleCheck,
	Clock,
	Download,
	FileText,
	Inbox,
	ListTodo,
	LogIn,
	ShieldCheck,
	Mail,
	PackageCheck,
	Receipt,
	ShoppingBag,
	ShoppingCart,
	TrendingUp,
	TriangleAlert,
	UserCheck,
	UserPlus,
	Users,
	Wallet,
	type LucideIcon
} from '#lib/icons/index.ts';
import { CORRECTION_PANE } from '#lib/features/attendance/index.ts';
import { REPORT_PANE } from '#lib/features/daily-reports/index.ts';
import { LEAVE_PANE } from '#lib/features/leave/index.ts';
import { REVIEW_PANE } from '#lib/features/reviews/index.ts';
import { MEMBER_PANE } from '#lib/features/users/index.ts';
import { isUuid } from '#lib/utils/uuid.ts';
import type { KnownCategory, NotificationDto } from './schemas.ts';

/** The kinds the inbox filters by, in chip order, each with its chip's i18n key. */
export const NOTICE_GROUPS = {
	sales: 'notifications.filter.sales',
	work: 'notifications.filter.work',
	stock: 'notifications.filter.stock',
	money: 'notifications.filter.money',
	account: 'notifications.filter.account'
} as const;

export type NoticeGroup = keyof typeof NOTICE_GROUPS;

export interface CategoryEntry {
	icon: LucideIcon;
	/** i18n key of the category's short name ("New lead"). */
	labelKey: string;
	/** The kind the inbox filters it under, or null when this build does not know it (shown under All only). */
	group: NoticeGroup | null;
	/** The page the notice opens, or null when this build has no page for it. */
	href: (n: NotificationDto) => string | null;
	/** The record the page opens as page state (a member in Team), or null: never in the URL. */
	pane: (n: NotificationDto) => NoticePane | null;
}

/** A record a notice opens in a state app's pane (`paneEntryState(key, id)`). */
export interface NoticePane {
	key: string;
	id: string;
}

type Target = NonNullable<NotificationDto['target']>;
type TargetKind = Target['kind'];

/** The record id of a target, only when it is a UUID: it is written into a path. */
const recordId = (t: Target): string | undefined => (t.id && isUuid(t.id) ? t.id : undefined);

const leadsView = (view: 'mine' | 'handover') =>
	resolve('/(app)/leads/[view=leadview]/[[id=uuid]]', { view });
const stockView = (view: 'medicines' | 'expiring' | 'low', id?: string) =>
	resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view, id });

/**
 * An approval request opens in the caller's box (`queue` for the approver, `mine` for the requester) and its kind.
 * The target names the request, not its kind (discounts or write-offs); Go's `deep_link` for these names THIS app's
 * route (`/approvals/{box}/{discounts|write-offs}/{id}`), so it is read for the kind only, never followed: only that
 * exact shape is taken, its parts rebuilt into the path. Anything else opens the box's discounts.
 * TODO(go-contract: INB-C3): the kind on the target itself; then `deep_link` is no longer read.
 */
const APPROVAL_LINK = /^\/approvals\/(queue|mine)\/(discounts|write-offs)\/([0-9a-f-]{36})$/;
const approval = (t: Target, n: NotificationDto): string => {
	const box = n.category === 'approval_requested' ? 'queue' : 'mine';
	const [, linkBox, kind, id] = APPROVAL_LINK.exec(n.deep_link ?? '') ?? [];
	const route = '/(app)/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]';
	const own = recordId(t) ?? (id && isUuid(id) ? id : undefined);
	if (linkBox === box && kind) {
		return resolve(route, { box, kind: kind as 'discounts' | 'write-offs', id: own });
	}
	return resolve(route, { box, kind: 'discounts' });
};

/** Where each kind of finished import is listed, by the kind in Go's `import_done_<kind>` source type. */
const IMPORT_PAGES: Readonly<Record<string, () => string>> = {
	suppliers: () => resolve('/(app)/purchase/import/suppliers'),
	products: () => resolve('/(app)/inventory/import/medicines'),
	batches: () => resolve('/(app)/inventory/import/batches'),
	users: () => resolve('/(app)/settings/users/import'),
	customers: () => resolve('/(app)/payments/import/customers'),
	leads: () => resolve('/(app)/leads/import'),
	lead_follow_ups: () => resolve('/(app)/leads/import'),
	customer_accounts: () => resolve('/(app)/payments/import/open-bills'),
	opening_receivables: () => resolve('/(app)/payments/import/open-bills'),
	opening_payables: () => resolve('/(app)/payments/import/open-bills')
};

/**
 * Where each kind of target opens, the one table. A batch is listed by the expiring view (a batch already expired on
 * hand is not: the expiring view holds sellable batches only, so that notice opens the whole catalogue, where its
 * stock shows); a product opens in the low-stock view. A task opens beside the tasks list; the tasks digest opens
 * the list.
 */
const TARGET_LINKS: Readonly<Record<TargetKind, (t: Target, n: NotificationDto) => string | null>> =
	{
		lead: (t) => {
			const id = recordId(t);
			return id ? resolve('/(app)/leads/[id=uuid]', { id }) : null;
		},
		leads: () => leadsView('handover'),
		lead_batch: () => leadsView('mine'),
		lead_handover: (t) => {
			const id = recordId(t);
			return id ? `${leadsView('mine')}?handover=${id}` : leadsView('mine');
		},
		work_item: (t) => {
			const id = recordId(t);
			return id ? resolve('/(app)/tasks/[[id=uuid]]', { id }) : null;
		},
		tasks: () => resolve('/(app)/tasks/[[id=uuid]]', {}),
		// People records open beside their list as page state (`TARGET_PANES`): their ids never go into a path
		leave_request: () => resolve('/(app)/team/leave'),
		attendance_correction: () => resolve('/(app)/team/attendance/corrections'),
		daily_report: () => resolve('/(app)/team/daily-reports'),
		performance_review: () => resolve('/(app)/team/reviews'),
		my_day: () => resolve('/(app)/home'),
		// a marketplace notice (an allowance alert): the wallet, where the allowance and its charges show
		marketplace: () =>
			resolve('/(app)/marketplace/[view=marketview]/[[id=uuid]]', { view: 'wallet' }),
		order: (t) =>
			resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'orders', id: recordId(t) }),
		// an invoice falling due, or overdue: its row in the Payments app's Due list
		invoice: (t) =>
			resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: 'due', id: recordId(t) }),
		// an opening receivable falling due (what a customer owed at the cut-over): its own record beside the Due list
		opening_receivable: (t) => {
			const id = recordId(t);
			return id
				? resolve('/(app)/payments/due/opening/[id=uuid]', { id })
				: resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: 'due' });
		},
		cheque: (t) =>
			resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', {
				view: 'bounced',
				id: recordId(t)
			}),
		receipt: (t) =>
			resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', {
				view: 'receipts',
				id: recordId(t)
			}),
		company_licences: () => resolve('/(app)/settings/tenant/licences'),
		// a lead that matched a saved search: the storefront's own page of it
		marketplace_lead: (t) =>
			resolve('/(app)/marketplace/[view=marketview]/[[id=uuid]]', {
				view: 'browse',
				id: recordId(t)
			}),
		// the import's own id opens nothing: the page of its kind
		import: (_t, n) => {
			const kind = n.source_entity_type?.replace(/^import_done_/, '') ?? '';
			return Object.hasOwn(IMPORT_PAGES, kind) ? (IMPORT_PAGES[kind]?.() ?? null) : null;
		},
		approval_request: approval,
		targets: () => resolve('/(app)/reports/targets/[view=targetview]', { view: 'month' }),
		batch: (_t, n) =>
			stockView(n.source_entity_type === 'batch_expired' ? 'medicines' : 'expiring'),
		product: (t) => stockView('low', recordId(t)),
		purchase_order: (t) => resolve('/(app)/purchase/orders/[[id=uuid]]', { id: recordId(t) }),
		purchase_bill: (t) => resolve('/(app)/purchase/bills/[[id=uuid]]', { id: recordId(t) }),
		// an opening payable falling due (what the company owed a supplier at the cut-over): its own record beside the
		// payables list
		opening_payable: (t) => {
			const id = recordId(t);
			return id
				? resolve('/(app)/purchase/payables/opening/[id=uuid]', { id })
				: resolve('/(app)/purchase/payables/[[id=uuid]]', {});
		},
		// goods sent for job work that are due back: the challan
		job_work_challan: (t) => resolve('/(app)/purchase/job-work/[[id=uuid]]', { id: recordId(t) }),
		// a file the member asked for: no page, choosing the notice downloads it (`targetExport`)
		export: () => null,
		team: () => resolve('/(app)/settings/users'),
		// a member who signed in to another company (owner decision 4): the Team list; the member opens as page state
		team_member: () => resolve('/(app)/settings/users'),
		// the member's own sign-in email changed, or their request was not approved: Account, under Security (no id)
		account: () => resolve('/(app)/settings/account/security'),
		// a sign-in email change waiting for its decider (ADR 0078): a company approver's queue, or LeadKart staff's
		email_change_request: (t) =>
			resolve('/(app)/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]', {
				box: 'queue',
				kind: 'email-changes',
				id: recordId(t)
			}),
		staff_email_change_request: (t) =>
			resolve('/(app)/operator/email-change-requests/[[id=uuid]]', { id: recordId(t) }),
		permission_requests: () =>
			resolve('/(app)/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]', {
				box: 'queue',
				kind: 'permissions'
			})
	};

/** The page a notice opens: its target's, or none when Go sent no target or a kind this build does not know. */
const targetHref = (n: NotificationDto): string | null => {
	const t = n.target;
	if (!t || !Object.hasOwn(TARGET_LINKS, t.kind)) return null;
	return TARGET_LINKS[t.kind](t, n);
};

/** The kinds whose record opens as page state on the page their link names, by that page's pane key. */
const TARGET_PANES: Partial<Record<TargetKind, string>> = {
	team_member: MEMBER_PANE,
	leave_request: LEAVE_PANE,
	attendance_correction: CORRECTION_PANE,
	daily_report: REPORT_PANE,
	performance_review: REVIEW_PANE
};

/** The record a notice opens in a pane, only when Go sent a UUID. */
const targetPane = (n: NotificationDto): NoticePane | null => {
	const t = n.target;
	const key = t && TARGET_PANES[t.kind];
	const id = t && recordId(t);
	return key && id ? { key, id } : null;
};

/** The export a notice downloads, only when Go sent a UUID. */
export const targetExport = (n: NotificationDto): string | null =>
	n.target?.kind === 'export' ? (recordId(n.target) ?? null) : null;

/** Every category opens the page its target names; only the icon, the name and the kind differ. */
const entry = (icon: LucideIcon, labelKey: string, group: NoticeGroup): CategoryEntry => ({
	icon,
	labelKey,
	group,
	href: targetHref,
	pane: targetPane
});

export const CATEGORIES: Record<KnownCategory, CategoryEntry> = {
	lead_assigned: entry(UserPlus, 'notifications.category.lead_assigned', 'sales'),
	lead_converted: entry(UserCheck, 'notifications.category.lead_converted', 'sales'),
	order_confirmed: entry(ShoppingCart, 'notifications.category.order_confirmed', 'sales'),
	order_delivered: entry(PackageCheck, 'notifications.category.order_delivered', 'sales'),
	work_item_assigned: entry(ListTodo, 'notifications.category.work_item_assigned', 'work'),
	work_item_overdue: entry(Clock, 'notifications.category.work_item_overdue', 'work'),
	stock_expiring: entry(TriangleAlert, 'notifications.category.stock_expiring', 'stock'),
	stock_below_reorder: entry(Boxes, 'notifications.category.stock_below_reorder', 'stock'),
	reminder: entry(AlarmClock, 'notifications.category.reminder', 'work'),
	member_handover: entry(ArrowLeftRight, 'notifications.category.member_handover', 'work'),
	target_set: entry(TrendingUp, 'notifications.category.target_set', 'sales'),
	approval_requested: entry(Inbox, 'notifications.category.approval_requested', 'work'),
	approval_decided: entry(CircleCheck, 'notifications.category.approval_decided', 'work'),
	invoice_due_soon: entry(Calendar, 'notifications.category.invoice_due_soon', 'money'),
	invoice_overdue: entry(Receipt, 'notifications.category.invoice_overdue', 'money'),
	cheque_bounced: entry(Ban, 'notifications.category.cheque_bounced', 'money'),
	purchase_order_overdue: entry(
		ShoppingBag,
		'notifications.category.purchase_order_overdue',
		'stock'
	),
	purchase_bill_due: entry(FileText, 'notifications.category.purchase_bill_due', 'money'),
	email_change: entry(Mail, 'notifications.category.email_change', 'account'),
	purchase_job_work_return_due: entry(
		AlarmClock,
		'notifications.category.purchase_job_work_return_due',
		'stock'
	),
	export: entry(Download, 'notifications.category.export', 'work'),
	members_added: entry(Users, 'notifications.category.members_added', 'account'),
	marketplace_allowance: entry(Wallet, 'notifications.category.marketplace_allowance', 'sales'),
	member_signed_in_elsewhere: entry(
		LogIn,
		'notifications.category.member_signed_in_elsewhere',
		'account'
	),
	account_security: entry(ShieldCheck, 'notifications.category.account_security', 'account'),
	leave_request: entry(Calendar, 'notifications.category.leave_request', 'work'),
	leave_decided: entry(CircleCheck, 'notifications.category.leave_decided', 'work'),
	attendance_correction: entry(Calendar, 'notifications.category.attendance_correction', 'work'),
	attendance_correction_decided: entry(
		CircleCheck,
		'notifications.category.attendance_correction_decided',
		'work'
	),
	daily_report_due: entry(FileText, 'notifications.category.daily_report_due', 'work'),
	daily_report_returned: entry(FileText, 'notifications.category.daily_report_returned', 'work'),
	performance_review_shared: entry(
		UserCheck,
		'notifications.category.performance_review_shared',
		'work'
	),
	work_item_review: entry(ListTodo, 'notifications.category.work_item_review', 'work'),
	work_item_returned: entry(ListTodo, 'notifications.category.work_item_returned', 'work'),
	work_item_due_soon: entry(Clock, 'notifications.category.work_item_due_soon', 'work'),
	new_lead: entry(UserPlus, 'notifications.category.new_lead', 'sales'),
	payment_received: entry(Wallet, 'notifications.category.payment_received', 'money'),
	import_done: entry(CircleCheck, 'notifications.category.import_done', 'work'),
	licence_expiry: entry(ShieldCheck, 'notifications.category.licence_expiry', 'account')
};

/** The categories of one kind: what the inbox asks Go for when that chip is on. */
export const categoriesOf = (group: NoticeGroup): string[] =>
	Object.entries(CATEGORIES)
		.filter(([, e]) => e.group === group)
		.map(([category]) => category);

/** A category this build does not know: a bell, a generic name, no link. */
const GENERIC: CategoryEntry = {
	icon: Bell,
	labelKey: 'notifications.category.other',
	group: null,
	href: () => null,
	pane: () => null
};

export function categoryEntry(category: string): CategoryEntry {
	return Object.hasOwn(CATEGORIES, category) ? CATEGORIES[category as KnownCategory] : GENERIC;
}
