/**
 * Realistic Indian pharma PCD stock, built on the generated contract: a product of a company, its batches, and the
 * ledger lines of a batch. Every factory takes overrides; the defaults are valid for Go's schemas.
 */
import type { z } from 'zod';
import type { BatchDto, MovementDto, ProductDto } from '#lib/api/generated/index.ts';

export const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const TENANT = U(900);
export const GST_12 = U(300);

export function product(
	over: Partial<z.input<typeof ProductDto>> = {}
): z.input<typeof ProductDto> {
	return {
		id: U(1),
		tenant_id: TENANT,
		sku: 'PCM-500',
		name: 'Paracip 500',
		dosage_form: 'Tablet',
		pack_size: '10 x 10',
		hsn_code: '30049099',
		gst_rate_bps: 1200,
		gst_rate_id: GST_12,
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

export function batch(over: Partial<z.input<typeof BatchDto>> = {}): z.input<typeof BatchDto> {
	return {
		id: U(50),
		product_id: U(1),
		tenant_id: TENANT,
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

export function movement(
	over: Partial<z.input<typeof MovementDto>> = {}
): z.input<typeof MovementDto> {
	return {
		id: U(70),
		batch_id: U(50),
		product_id: U(1),
		tenant_id: TENANT,
		type: 'inbound',
		quantity: 1240,
		quantity_on_hand_after: 1240,
		reason: 'Opening stock',
		actor_membership_id: U(5),
		occurred_at: '2026-04-02T10:00:00+05:30',
		...over
	};
}
