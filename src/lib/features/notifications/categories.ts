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
	Bell,
	Boxes,
	Clock,
	ListTodo,
	PackageCheck,
	ShoppingCart,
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
	reminder: { icon: AlarmClock, labelKey: 'notifications.category.reminder', href: none }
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
