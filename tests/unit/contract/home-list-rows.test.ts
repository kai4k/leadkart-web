/**
 * RR2-M4: the web's `HOME_LIST_ROWS` is Go's `HomeListRows`, read from the contract, not a hand copy. Go states the cap
 * as each Home list's `items` `maxItems` (leadkart-go `TestHomeSpec_EveryListCard_StatesHomeListRowsAsMaxItems`), the
 * generated schema carries it, and a Go change of the cap fails here until the web re-plans its Home (the fit at FHD
 * is proven at this many rows: `GO_ROW_CAPS`, `homeSummaryAtCaps`).
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { HOME_LIST_ROWS } from '#lib/features/home/list-rows.ts';
import { homeSummarySchema } from '#lib/features/home/schemas.ts';
import { GO_ROW_CAPS } from '../../support/home-fixtures.ts';

type JsonSchema = { properties?: Record<string, JsonSchema>; maxItems?: number };

const widgets = (z.toJSONSchema(homeSummarySchema, { unrepresentable: 'any' }) as JsonSchema)
	.properties!.widgets!.properties!;
const maxItemsOf = (key: string) => widgets[key]?.properties?.items?.maxItems;

const LISTS = [
	'approvals',
	'recent_activity',
	'on_the_road',
	'stock_alerts',
	'follow_ups',
	'my_orders',
	'invoices_to_raise',
	'payment_reminders'
] as const;

describe('the Home list cap comes from the Go contract', () => {
	it.each(LISTS)('%s: the generated maxItems is HOME_LIST_ROWS', (key) => {
		expect(maxItemsOf(key)).toBe(HOME_LIST_ROWS);
	});

	it('the fixtures cap every list at the contract, and the bar cards at theirs', () => {
		for (const [key, cap] of Object.entries(GO_ROW_CAPS)) {
			if (key === 'today') continue; // one row per kind the Home has, no list cap in the contract
			expect(cap, key).toBe(maxItemsOf(key));
		}
	});
});
