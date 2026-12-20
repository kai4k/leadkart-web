import { describe, expect, it } from 'vitest';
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
import { RECEIPTS_LIST } from '#lib/features/payments/list-config.ts';
import { SUPPLIER_PAYMENTS_LIST } from '#lib/features/purchase/list-config.ts';
import { TARGETS_LIST } from '#lib/features/targets/list-config.ts';

const LISTS = [
	DISPATCH_LIST,
	MEDICINES_LIST,
	BATCHES_LIST,
	MOVEMENTS_LIST,
	LEADS_LIST,
	FOLLOW_UPS_LIST,
	MARKETPLACE_LIST,
	PURCHASES_LIST,
	WALLET_LIST,
	SUPPLY_CATALOGUE_LIST,
	SUPPLY_CONTACTS_LIST,
	SUPPLY_PILOTS_LIST,
	RECEIPTS_LIST,
	SUPPLIER_PAYMENTS_LIST,
	TARGETS_LIST
];

describe('what a saved view keeps', () => {
	it.each(LISTS.map((c) => [c.key, c] as const))(
		'%s names only filters its list has',
		(_key, config) => {
			expect(config.saved).toBeDefined();
			expect((config.saved?.url ?? []).filter((k) => !(k in config.url))).toEqual([]);
			expect((config.saved?.page ?? []).filter((k) => !(k in (config.page ?? {})))).toEqual([]);
		}
	);
});
