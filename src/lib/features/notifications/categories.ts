/**
 * What each notification category looks like and where it goes: ONE table, `CATEGORIES`, keyed by Go's category
 * (the generated enum). A new category from Go is one entry here (its icon, its label key in `en.json`, the page
 * it opens); `Record<KnownCategory, ...>` makes the compiler ask for it the moment the contract is regenerated.
 *
 * A category this build has never heard of (Go ships one before the web does) is not an error: `categoryEntry`
 * answers the generic entry, so the notice still reads, with no link.
 *
 * Links go where the notice's source record lives, built from the record's id (a UUID, validated: the id comes
 * from the wire and is written into a path). Never a person, member or company id (CLAUDE.md rule 10). Go's own
 * `deep_link` is NOT followed: it names Go's routes (`/crm/leads/...`), not this app's.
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
	FileText,
	Inbox,
	ListTodo,
	PackageCheck,
	Receipt,
	ShoppingBag,
	ShoppingCart,
	TrendingUp,
	TriangleAlert,
	UserCheck,
	UserPlus,
	type LucideIcon
} from '#lib/icons/index.ts';
import { isUuid } from '#lib/utils/uuid.ts';
import type { KnownCategory, NotificationDto } from './schemas.ts';

export interface CategoryEntry {
	icon: LucideIcon;
	/** i18n key of the category's short name ("New lead"). */
	labelKey: string;
	/** The page the notice opens, or null when this build has no page for it. */
	href: (n: NotificationDto) => string | null;
}

const none = (): null => null;

/** The record's page when the notice carries its id. */
const lead = (n: NotificationDto): string | null =>
	n.source_entity_id && isUuid(n.source_entity_id)
		? resolve('/(app)/leads/[id=uuid]', { id: n.source_entity_id })
		: null;

/** An order opens in the Orders app, in its own list; without an id, the list. */
const order = (n: NotificationDto): string =>
	n.source_entity_id && isUuid(n.source_entity_id)
		? resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', {
				kind: 'orders',
				id: n.source_entity_id
			})
		: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'orders' });

/** Stock notices name a batch or a product by a composite key, so they open the view that lists them. */
const stockView = (view: 'medicines' | 'expiring' | 'low') =>
	resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view });

/**
 * `stock_expiring` covers two source types: a batch nearing its last sale day (`batch_expiry_tier`, listed by the
 * expiring view) and a batch already expired on hand (`batch_expired`), which the expiring view does NOT list (it
 * holds sellable batches only), so that one opens the whole catalogue, where its stock shows.
 * TODO(go-contract: INB-C2): a structured target would open the batch or the product itself.
 */
const expiring = (n: NotificationDto): string =>
	stockView(n.source_entity_type === 'batch_expired' ? 'medicines' : 'expiring');

/**
 * The record a daily scan's notice is about: Go keys it `<record id>:<day>` (one notice per record per day). Only a
 * UUID before the colon is a record; anything else is none.
 */
const scannedRecord = (n: NotificationDto): string | undefined => {
	const id = n.source_entity_id?.split(':')[0];
	return id && isUuid(id) ? id : undefined;
};

/** An invoice falling due, or overdue: its row in the Payments app's Due list (the list without a record). */
const dueInvoice = (n: NotificationDto): string =>
	resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', {
		view: 'due',
		id: scannedRecord(n)
	});

const bouncedCheque = (n: NotificationDto): string =>
	resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', {
		view: 'bounced',
		id: n.source_entity_id && isUuid(n.source_entity_id) ? n.source_entity_id : undefined
	});

const purchaseOrder = (n: NotificationDto): string =>
	resolve('/(app)/purchase/orders/[[id=uuid]]', { id: scannedRecord(n) });

const purchaseBill = (n: NotificationDto): string =>
	resolve('/(app)/purchase/bills/[[id=uuid]]', { id: scannedRecord(n) });

/**
 * An approval request opens in the caller's box (`queue` for the approver, `mine` for the requester) and its kind.
 * The kind is not in the notice's source fields; Go's `deep_link` for these names THIS app's route
 * (`/approvals/{box}/{discounts|write-offs}/{id}`), so it is read, never followed: only that exact shape is taken, its
 * parts rebuilt into the path. Anything else opens the box's discounts.
 */
const APPROVAL_LINK = /^\/approvals\/(queue|mine)\/(discounts|write-offs)\/([0-9a-f-]{36})$/;
const approval =
	(box: 'queue' | 'mine') =>
	(n: NotificationDto): string => {
		const [, linkBox, kind, id] = APPROVAL_LINK.exec(n.deep_link ?? '') ?? [];
		const route = '/(app)/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]';
		if (linkBox === box && id && isUuid(id)) {
			return resolve(route, { box, kind: kind as 'discounts' | 'write-offs', id });
		}
		return resolve(route, { box, kind: 'discounts' });
	};

/**
 * A leaver's hand-over tells each person what is now theirs (ADR 0077); the source type says which one this is: the
 * new owner of the leads sees the book they were handed among their own leads, the leaver's manager the leads still
 * with inactive owners, the admin the team, the approver the permission requests that now wait for them. Tasks have
 * no page in this build, and a report whose manager moved needs none.
 */
const leadsView = (view: 'mine' | 'handover') =>
	resolve('/(app)/leads/[view=leadview]/[[id=uuid]]', { view });
const HANDOVER_LINKS: Readonly<Record<string, (n: NotificationDto) => string>> = {
	member_handover_receiver_leads: (n) =>
		n.source_entity_id && isUuid(n.source_entity_id)
			? `${leadsView('mine')}?handover=${n.source_entity_id}`
			: leadsView('mine'),
	member_handover_lead: () => leadsView('handover'),
	member_handover_admin: () => resolve('/(app)/settings/users'),
	member_handover_approver: () =>
		resolve('/(app)/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]', {
			box: 'queue',
			kind: 'permissions'
		})
};
const handover = (n: NotificationDto): string | null => {
	const type = n.source_entity_type ?? '';
	const link = Object.hasOwn(HANDOVER_LINKS, type) ? HANDOVER_LINKS[type] : undefined;
	return link ? link(n) : null;
};

export const CATEGORIES: Record<KnownCategory, CategoryEntry> = {
	lead_assigned: { icon: UserPlus, labelKey: 'notifications.category.lead_assigned', href: lead },
	lead_converted: {
		icon: UserCheck,
		labelKey: 'notifications.category.lead_converted',
		href: lead
	},
	order_confirmed: {
		icon: ShoppingCart,
		labelKey: 'notifications.category.order_confirmed',
		href: order
	},
	order_delivered: {
		icon: PackageCheck,
		labelKey: 'notifications.category.order_delivered',
		href: order
	},
	work_item_assigned: {
		icon: ListTodo,
		labelKey: 'notifications.category.work_item_assigned',
		href: none
	},
	work_item_overdue: {
		icon: Clock,
		labelKey: 'notifications.category.work_item_overdue',
		href: none
	},
	stock_expiring: {
		icon: TriangleAlert,
		labelKey: 'notifications.category.stock_expiring',
		href: expiring
	},
	stock_below_reorder: {
		icon: Boxes,
		labelKey: 'notifications.category.stock_below_reorder',
		href: () => stockView('low')
	},
	reminder: { icon: AlarmClock, labelKey: 'notifications.category.reminder', href: none },
	member_handover: {
		icon: ArrowLeftRight,
		labelKey: 'notifications.category.member_handover',
		href: handover
	},
	target_set: {
		icon: TrendingUp,
		labelKey: 'notifications.category.target_set',
		href: () => resolve('/(app)/reports/targets/[view=targetview]', { view: 'month' })
	},
	approval_requested: {
		icon: Inbox,
		labelKey: 'notifications.category.approval_requested',
		href: approval('queue')
	},
	approval_decided: {
		icon: CircleCheck,
		labelKey: 'notifications.category.approval_decided',
		href: approval('mine')
	},
	invoice_due_soon: {
		icon: Calendar,
		labelKey: 'notifications.category.invoice_due_soon',
		href: dueInvoice
	},
	invoice_overdue: {
		icon: Receipt,
		labelKey: 'notifications.category.invoice_overdue',
		href: dueInvoice
	},
	cheque_bounced: {
		icon: Ban,
		labelKey: 'notifications.category.cheque_bounced',
		href: bouncedCheque
	},
	purchase_order_overdue: {
		icon: ShoppingBag,
		labelKey: 'notifications.category.purchase_order_overdue',
		href: purchaseOrder
	},
	purchase_bill_due: {
		icon: FileText,
		labelKey: 'notifications.category.purchase_bill_due',
		href: purchaseBill
	}
};

/** A category this build does not know: a bell, a generic name, no link. */
const GENERIC: CategoryEntry = {
	icon: Bell,
	labelKey: 'notifications.category.other',
	href: none
};

export function categoryEntry(category: string): CategoryEntry {
	return Object.hasOwn(CATEGORIES, category) ? CATEGORIES[category as KnownCategory] : GENERIC;
}
