/**
 * Stock fixtures as Go answers them (generated `ProductDto`, `BatchDto`, `MovementDto`): realistic PCD pharma stock,
 * every required field present so the fixture contract accepts them. Shared by the e2e and a11y specs.
 */
import { TEST_TENANT_ID } from './fake-jwt';

export const stockId = (n: number) =>
	`00000000-0000-4000-8000-0000000007${String(n).padStart(2, '0')}`;

export const GST_12_ID = stockId(90);
export const SCHEDULE_H_ID = stockId(91);
export const ACTOR_ID = stockId(80);

export const STOCK_READ = ['inventory.catalog.read', 'inventory.stock.read'];
export const STOCK_MANAGE = [
	...STOCK_READ,
	'inventory.catalog.manage',
	'inventory.stock.manage',
	'identity.users.view'
];

export function stockProduct(n: number, over: Record<string, unknown> = {}) {
	return {
		id: stockId(n),
		tenant_id: TEST_TENANT_ID,
		sku: `PCM-${500 + n}`,
		name: 'Paracip 500',
		dosage_form: 'Tablet',
		pack_size: '10 x 10',
		hsn_code: '30049099',
		gst_rate_bps: 1200,
		gst_rate_id: GST_12_ID,
		gst_rate_label: '12%',
		manufacturer: 'Zenith Remedies Pvt Ltd, Baddi',
		generic_name: 'Paracetamol',
		composition: 'Paracetamol IP 500 mg',
		storage_condition: 'Store below 25 C, away from light',
		is_active: true,
		created_at: '2026-04-01T09:30:00+05:30',
		updated_at: '2026-11-20T11:00:00+05:30',
		product_category: 'Analgesic',
		reorder_level: 2000,
		expiry_alert_threshold_days: 90,
		stock_on_hand: 6240,
		stock_reserved: 240,
		stock_available: 6000,
		stock_unsellable: 0,
		stock_quarantined: 0,
		default_sale_rate_paise: 4500,
		earliest_expiry: '2027-09-30T00:00:00+05:30',
		...over
	};
}

export function stockBatch(n: number, productN: number, over: Record<string, unknown> = {}) {
	return {
		id: stockId(n),
		product_id: stockId(productN),
		tenant_id: TEST_TENANT_ID,
		batch_number: 'PCM-2211',
		manufacture_date: '2026-03-01T00:00:00+05:30',
		expiry_month: '2027-09',
		expiry_date: '2027-09-30T00:00:00+05:30',
		manufacturer_name: 'Zenith Remedies Pvt Ltd, Baddi',
		manufacturing_licence_number: 'HP/MNB/2019/0457',
		mrp_paise: 5200,
		purchase_price_paise: 3100,
		quantity_on_hand: 1240,
		quantity_reserved: 40,
		quantity_quarantined: 0,
		quantity_available: 1200,
		quantity_unsellable: 0,
		sellable: true,
		last_sellable_day: '2027-08-31',
		past_printed_expiry: false,
		version: 3,
		created_at: '2026-04-02T10:00:00+05:30',
		updated_at: '2026-11-18T10:00:00+05:30',
		...over
	};
}

export function stockMovement(n: number, batchN: number, productN: number, over = {}) {
	return {
		id: stockId(n),
		batch_id: stockId(batchN),
		product_id: stockId(productN),
		tenant_id: TEST_TENANT_ID,
		type: 'inbound',
		quantity: 1240,
		quantity_on_hand_after: 1240,
		reason: 'Opening stock',
		actor_membership_id: ACTOR_ID,
		occurred_at: '2026-04-02T10:00:00+05:30',
		...over
	};
}

export const EMPTY_STOCK_PAGE = { items: [], has_more: false };
