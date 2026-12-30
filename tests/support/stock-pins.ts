/**
 * The stock record the Stock specs and unit tests were written against (Paracip 500, its batch PCM-2211, the
 * opening-stock line), pinned in ONE place for the e2e builders (`tests/e2e/helpers/stock-fixtures.ts`) and the unit
 * builders (`tests/unit/features/inventory/inventory-record-factories.ts`), which add their own ids. The generator
 * (`tests/support/fake`) fills whatever else Go requires, so a field Go adds needs no edit here. A new test does not
 * extend this: it calls `fakeProduct` / `fakeBatch` and overrides what it asserts on.
 */
export const PARACIP_500 = {
	sku: 'PCM-500',
	name: 'Paracip 500',
	dosage_form: 'Tablet',
	pack_size: '10 x 10',
	hsn_code: '30049099',
	gst_rate_bps: 1800,
	gst_rate_label: '18%',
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
	earliest_expiry: '2027-09-30T00:00:00+05:30'
} as const;

export const PCM_2211 = {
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
	updated_at: '2026-11-18T10:00:00+05:30'
} as const;

export const OPENING_STOCK = {
	type: 'inbound',
	quantity: 1240,
	quantity_on_hand_after: 1240,
	reason: 'Opening stock',
	occurred_at: '2026-04-02T10:00:00+05:30'
} as const;
