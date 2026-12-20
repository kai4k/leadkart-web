import { describe, expect, it } from 'vitest';
import { APPROVALS_MINE_LIST, APPROVALS_QUEUE_LIST } from '#lib/features/approvals/list-config.ts';
import { DISPATCH_LIST } from '#lib/features/dispatch/list-config.ts';
import { MEDICINES_LIST } from '#lib/features/inventory/list-config.ts';
import { BATCHES_LIST, MOVEMENTS_LIST } from '#lib/features/inventory/register-config.ts';
import { LEADS_LIST } from '#lib/features/leads/list-config.ts';
import { FOLLOW_UPS_LIST } from '#lib/features/leads/followups/list-config.ts';
import {
	MARKETPLACE_LIST,
	PURCHASES_LIST,
	WALLET_LIST
} from '#lib/features/marketplace/list-config.ts';
import {
	SUPPLY_CATALOGUE_LIST,
	SUPPLY_CONTACTS_LIST,
	SUPPLY_PILOTS_LIST
} from '#lib/features/operator/supply/list-config.ts';
import { ORDERS_LIST, QUOTATIONS_LIST } from '#lib/features/orders/list-config.ts';
import {
	CHEQUES_LIST,
	CUSTOMERS_LIST,
	DUE_LIST,
	RECEIPTS_LIST,
	SLIPS_LIST
} from '#lib/features/payments/list-config.ts';
import { PERMISSION_QUEUE_LIST } from '#lib/features/permission-requests/list-config.ts';
import { SUPPLIER_PAYMENTS_LIST } from '#lib/features/purchase/list-config.ts';
import { TARGETS_LIST } from '#lib/features/targets/list-config.ts';

const words = (keys: string): string[] => (keys === '' ? [] : keys.split(' '));

/** Go's storable `url` keys per list (leadkart-go docs/BFF_API_CHANGES.md §5bv, commit 0d40b41f). */
const LISTS = [
	[
		LEADS_LIST,
		'stage temperature source business_type medicine_system follow_up state pincode created_from created_to ' +
			'converted_from converted_to last_contacted_from last_contacted_to not_contacted_since has_phone ' +
			'has_gst has_drug_licence missing handover'
	],
	[FOLLOW_UPS_LIST, 'due type due_from due_to'],
	// Go also takes `customer_lead_id` and `order_id`: here they arrive as links, not as filters of the list
	[RECEIPTS_LIST, 'status method received_from received_to'],
	[QUOTATIONS_LIST, 'status needs_approval amount_min amount_max placed_from placed_to'],
	[ORDERS_LIST, 'status stock invoiced dispatched amount_min amount_max placed_from placed_to'],
	[
		DUE_LIST,
		'status bucket missing issued_from issued_to outstanding_min outstanding_max cheque_in_hand'
	],
	[CUSTOMERS_LIST, 'hold over_limit has_overdue'],
	[CHEQUES_LIST, 'cheque_from cheque_to amount_min amount_max'],
	[SLIPS_LIST, 'bank_account state date_from date_to'],
	[APPROVALS_QUEUE_LIST, 'created_from created_to'],
	[APPROVALS_MINE_LIST, 'created_from created_to'],
	// Go also takes `status` and `low_stock`: this list has no such URL filter
	[
		MEDICINES_LIST,
		'missing out_of_stock quarantined own_brand schedule gst_rate hsn expiring_within_days'
	],
	[BATCHES_LIST, 'product_id status has_stock expiring_within_days expiry_from expiry_to'],
	[MOVEMENTS_LIST, 'type product_id batch_id occurred_from occurred_to'],
	// Go also takes `status`: here it is the route, not a URL filter
	[DISPATCH_LIST, 'created_from created_to dispatched_from dispatched_to'],
	[SUPPLIER_PAYMENTS_LIST, 'status method paid_from paid_to supplier_id'],
	[PERMISSION_QUEUE_LIST, 'created_from created_to'],
	[
		SUPPLY_CATALOGUE_LIST,
		'listing_state availability tier verified_via gst_verified verified_from verified_to'
	],
	[SUPPLY_CONTACTS_LIST, 'state callback_due created_from created_to'],
	[SUPPLY_PILOTS_LIST, 'mode ended'],
	[
		MARKETPLACE_LIST,
		'pincode_prefix price_min price_max slots_min business_type medicine_system order_value buy_timeline ' +
			'tier verified_within_days has_drug_licence has_gst gst_verified exclusive'
	],
	[PURCHASES_LIST, 'state pricing_mode tier purchased_from purchased_to'],
	[WALLET_LIST, 'kind at_from at_to'],
	[TARGETS_LIST, '']
] as const;

describe('what a saved view keeps', () => {
	it.each(LISTS.map(([c, keys]) => [c.key, c, keys] as const))(
		'%s names only filters its list has',
		(_key, config) => {
			expect(config.saved).toBeDefined();
			expect((config.saved?.url ?? []).filter((k) => !(k in config.url))).toEqual([]);
			expect((config.saved?.page ?? []).filter((k) => !(k in (config.page ?? {})))).toEqual([]);
		}
	);

	it.each(LISTS.map(([c, keys]) => [c.key, c, keys] as const))(
		'%s stores exactly the URL keys Go takes',
		(_key, config, keys) => {
			const as: Readonly<Record<string, string>> = config.saved?.as ?? {};
			const stored = (config.saved?.url ?? []).map((k) => as[k] ?? k);
			expect(stored.toSorted()).toEqual(words(keys).toSorted());
		}
	);

	it.each(LISTS.map(([c]) => [c.key, c] as const))(
		'%s bounds every amount it stores as Go does',
		(_key, config) => {
			const amounts = (config.saved?.url ?? []).filter((k) =>
				/^(amount|outstanding|price)_(min|max)$/.test(k)
			);
			expect(amounts.map((k) => config.saved?.max?.[k])).toEqual(
				amounts.map((k) => (k.startsWith('price') ? 999_999_999 : 5_999_999_999))
			);
		}
	);
});
