/**
 * Stock view-models: pure transforms of Go's product, batch and movement into what the screen draws, and the form
 * values into Go's requests. No async, no DOM.
 */
import { describe, expect, it } from 'vitest';
import {
	addBatchBody,
	batchStatus,
	createProductBody,
	daysBetween,
	logMovementBody,
	needsApproval,
	stockChangeBody,
	movementLine,
	movementOptions,
	productListParams,
	productOptions,
	productRow,
	productStatus,
	stockFigures,
	STOCK_EMPTY,
	updateProductBody,
	productFacts,
	productMeta,
	batchAsks,
	batchFillable,
	batchName,
	fillBatchBody
} from '#lib/features/inventory/view-models.ts';
import { EXPIRING_SOON_DAYS, STOCK_VIEWS } from '#lib/features/inventory/views.ts';
import { formatExpiryMonth, parseExpiryMonth } from '#lib/utils/expiry-month.ts';
import { productFilterAccept } from '#lib/features/inventory/filter-fields.ts';
import {
	batchSchema,
	fillBatchFormSchema,
	logMovementFormSchema,
	movementSchema,
	productSchema,
	updateProductFormSchema,
	withScheduleMode
} from '#lib/features/inventory/schemas.ts';
import { batch, movement, product, U } from './inventory-record-factories';

const NOW = new Date('2026-11-26T09:00:00+05:30');
const p = (over = {}) => productSchema.parse(product(over));
const b = (over = {}) => batchSchema.parse(batch(over));
const m = (over = {}) => movementSchema.parse(movement(over));

describe('views and the list query', () => {
	it('the views are the section nav of the app, each with a label', () => {
		expect(STOCK_VIEWS.map((v) => v.id)).toEqual([
			'medicines',
			'low',
			'expiring',
			'held',
			'inactive'
		]);
	});

	it('medicines asks for the active products, inactive for the inactive ones', () => {
		expect(productListParams('medicines', {})).toEqual({ status: 'active' });
		expect(productListParams('inactive', {})).toEqual({ status: 'inactive' });
	});

	it('running low and expiring soon are Go filters, never a client filter', () => {
		expect(productListParams('low', {})).toEqual({ status: 'active', low_stock: true });
		expect(productListParams('expiring', {})).toEqual({
			status: 'active',
			expiring_within_days: EXPIRING_SOON_DAYS
		});
		expect(productListParams('held', {})).toEqual({ status: 'active', quarantined: true });
	});

	it('the URL filters refuse what Go would answer 400 for: a NUL, a text past its length', () => {
		const accept = productFilterAccept;
		expect(accept.category('Analgesic')).toBe(true);
		expect(accept.category('pa\u0000ra')).toBe(false);
		expect(accept.category('x'.repeat(65))).toBe(false);
		expect(accept.dosage_form('Tablet')).toBe(true);
		expect(accept.dosage_form('x'.repeat(51))).toBe(false);
	});

	it('search and category go to Go trimmed; blanks and a hand-typed unknown key are absent', () => {
		expect(
			productListParams('medicines', { category: ['Analgesic'], dosage_form: [' '] }, '  para ')
		).toEqual({ status: 'active', search: 'para', category: ['Analgesic'] });
	});

	it('the search is page state: a `q` in the URL is not read, and a text Go would refuse is not sent', () => {
		// @ts-expect-error q is not a URL filter
		expect(productListParams('medicines', { q: 'para' })).toEqual({ status: 'active' });
		expect(productListParams('medicines', {}, 'pa\u0000ra')).toEqual({ status: 'active' });
		expect(productListParams('medicines', {}, 'x'.repeat(101))).toEqual({ status: 'active' });
		expect(productListParams('medicines', {}, 'para')).toEqual({
			status: 'active',
			search: 'para'
		});
	});
});

describe('product rows', () => {
	it('a row names the medicine, its SKU, form and pack, and the stock on hand', () => {
		expect(productRow(p(), NOW)).toMatchObject({
			id: U(1),
			title: 'Paracip 500',
			sub: 'PCM-500 · Tablet · 10 x 10',
			onHand: '6,240',
			statusLabel: 'In stock',
			statusVariant: 'success'
		});
	});

	it('status: inactive beats everything, then out of stock, running low, expiring soon', () => {
		expect(productStatus(p({ is_active: false, stock_on_hand: 0 }), NOW).label).toBe('Inactive');
		expect(productStatus(p({ stock_on_hand: 0, stock_available: 0 }), NOW).label).toBe(
			'Out of stock'
		);
		expect(productStatus(p({ stock_on_hand: 1150, stock_available: 1150 }), NOW)).toEqual({
			label: 'Running low',
			variant: 'danger'
		});
		expect(productStatus(p({ earliest_expiry: '2027-01-15T00:00:00+05:30' }), NOW)).toEqual({
			label: 'Expiring soon',
			variant: 'warning'
		});
	});

	it('a product with no reorder level is never low (Go: reorder_level 0 is never low on stock)', () => {
		expect(
			productStatus(p({ reorder_level: 0, stock_on_hand: 3, stock_available: 3 }), NOW).label
		).toBe('In stock');
	});

	it('expiring soon follows the product own alert threshold', () => {
		const soon = '2027-01-10T00:00:00+05:30'; // 45 days
		expect(
			productStatus(p({ earliest_expiry: soon, expiry_alert_threshold_days: 30 }), NOW).label
		).toBe('In stock');
		expect(
			productStatus(p({ earliest_expiry: soon, expiry_alert_threshold_days: 60 }), NOW).label
		).toBe('Expiring soon');
	});

	it('in the expiring view a row never reads "In stock": Go already found a batch to sell within the window', () => {
		const later = '2027-06-30T00:00:00Z'; // past the product's own 30-day alert
		const row = productRow(
			p({ earliest_expiry: later, expiry_alert_threshold_days: 30 }),
			NOW,
			'expiring'
		);
		expect(row.statusLabel).toBe('Expiring soon');
		expect(
			productRow(p({ earliest_expiry: later, expiry_alert_threshold_days: 30 }), NOW).statusLabel
		).toBe('In stock');
		expect(STOCK_VIEWS.find((v) => v.id === 'expiring')?.label).toBe(
			`Sell within ${EXPIRING_SOON_DAYS} days`
		);
	});

	it("the earliest expiry is read as India's calendar day, whatever offset Go wrote it in", () => {
		// 2027-01-14 18:30 UTC is 2027-01-15 00:00 in India: 50 days from NOW, inside a 50-day threshold
		const expiry = '2027-01-14T18:30:00Z';
		expect(
			productStatus(p({ earliest_expiry: expiry, expiry_alert_threshold_days: 49 }), NOW).label
		).toBe('In stock');
		expect(
			productStatus(p({ earliest_expiry: expiry, expiry_alert_threshold_days: 50 }), NOW).label
		).toBe('Expiring soon');
	});

	it('every view has its own empty state (keyed, not a ternary ladder)', () => {
		for (const v of STOCK_VIEWS) expect(STOCK_EMPTY[v.id].title, v.id).toBeTruthy();
		expect(STOCK_EMPTY.held.title).toBe('Nothing is held back');
	});

	it('the figures of a product: on hand, reserved, available, held back, past its last sale day', () => {
		expect(stockFigures(p({ stock_quarantined: 150, stock_unsellable: 20 }))).toEqual([
			{ key: 'on_hand', label: 'On hand', value: '6,240' },
			{ key: 'reserved', label: 'Reserved for orders', value: '240' },
			{ key: 'available', label: 'Available to sell', value: '6,000' },
			{ key: 'quarantined', label: 'Held back', value: '150' },
			{ key: 'unsellable', label: 'Past its last sale day', value: '20' }
		]);
	});
});

describe('productOptions (the one product typeahead)', () => {
	const hit = p({
		id: U(9),
		name: 'Paracetamol 650',
		sku: 'PCM-650',
		pack_size: '10x10',
		default_sale_rate_paise: 12_550
	});
	it('reads a product as its name, then SKU and pack', () => {
		expect(productOptions([hit])).toEqual([
			{ value: U(9), label: 'Paracetamol 650', description: 'PCM-650 · 10x10' }
		]);
	});
	it('a selling document also shows the default sale rate', () => {
		expect(productOptions([hit], { saleRate: true })[0]?.description).toBe(
			'PCM-650 · 10x10 · ₹125.50'
		);
	});
	it('a medicine an import left without a pack or a GST rate: no empty part, and a sale says it cannot be sold', () => {
		const gap = p({ ...hit, pack_size: null, gst_rate_bps: null });
		expect(productOptions([gap])[0]?.description).toBe('PCM-650');
		expect(productOptions([gap], { saleRate: true })[0]?.description).toBe(
			'PCM-650 · ₹125.50 · No GST rate yet: set it in Stock to sell it'
		);
	});
});

describe('days and expiry months', () => {
	// the business day itself is tested with the business clock (tests/unit/utils/business-time.test.ts)
	it('days between two calendar days', () => {
		expect(daysBetween('2026-11-26', '2026-12-26')).toBe(30);
		expect(daysBetween('2026-11-26', '2026-11-26')).toBe(0);
		expect(daysBetween('2026-11-26', '2026-11-20')).toBe(-6);
		expect(daysBetween('2026-02-28', '2026-03-01')).toBe(1);
	});

	it('a printed expiry month: 03/2027, 3/2027, 03-2027 and 2027-03 all mean March 2027', () => {
		for (const text of ['03/2027', '3/2027', '03-2027', '2027-03', ' 03 / 2027 '])
			expect(parseExpiryMonth(text)).toBe('2027-03');
	});

	it('anything else is not an expiry month', () => {
		for (const text of ['', '13/2027', '00/2027', '03/27', 'March 2027', '2027-3-1', '03/1999'])
			expect(parseExpiryMonth(text)).toBeUndefined();
	});

	it('an expiry month shows as "Mar 2027"', () => {
		expect(formatExpiryMonth('2027-03')).toBe('Mar 2027');
		expect(formatExpiryMonth('2026-12')).toBe('Dec 2026');
	});
});

describe('a batch status (FEFO)', () => {
	it('past the printed expiry is Expired, past the last sale day Not sellable', () => {
		expect(batchStatus(b({ past_printed_expiry: true, sellable: false }), NOW)).toEqual({
			label: 'Expired',
			variant: 'danger'
		});
		expect(batchStatus(b({ sellable: false }), NOW)).toEqual({
			label: 'Not sellable',
			variant: 'warning'
		});
	});

	it('a batch an import left without an expiry has no last sale day and is not sellable', () => {
		expect(batchStatus(b({ expiry_month: null, last_sellable_day: null }), NOW).label).toBe(
			'Not sellable'
		);
	});

	it('stock held back says so', () => {
		expect(batchStatus(b({ quantity_quarantined: 150 }), NOW).label).toBe('Held back');
	});

	it('a batch whose last sale day is near says how long is left; a far one is sellable', () => {
		expect(batchStatus(b({ last_sellable_day: '2026-12-26' }), NOW)).toEqual({
			label: 'Sell within 30 days',
			variant: 'warning'
		});
		expect(batchStatus(b({ last_sellable_day: '2026-11-27' }), NOW).label).toBe('Sell by tomorrow');
		expect(batchStatus(b(), NOW)).toEqual({ label: 'Sellable', variant: 'success' });
	});
});

describe('moving stock', () => {
	const types = (batchOver = {}) => movementOptions(b(batchOver)).map((o) => o.value);

	it('a live batch with free stock may take stock in, out, or be set apart', () => {
		expect(types()).toEqual(['inbound', 'outbound', 'adjustment', 'quarantine', 'rebatch']);
	});

	it('only stock set apart may be released or written off', () => {
		expect(types({ quantity_quarantined: 150 })).toEqual([
			'inbound',
			'outbound',
			'adjustment',
			'quarantine',
			'release_quarantine',
			'write_off',
			'rebatch'
		]);
	});

	it('an expired batch takes no stock in or out and releases none (Go: batch_expired); it can still be set apart or written off', () => {
		expect(types({ past_printed_expiry: true, quantity_quarantined: 10 })).toEqual([
			'adjustment',
			'quarantine',
			'write_off',
			'rebatch'
		]);
		expect(types({ quantity_available: 0, quantity_on_hand: 0 })).toEqual([
			'inbound',
			'adjustment'
		]);
	});

	it('each option says how many it can take', () => {
		const opts = movementOptions(b({ quantity_quarantined: 150 }));
		const max = (v: string) => opts.find((o) => o.value === v)?.max;
		expect(max('inbound')).toBeUndefined();
		expect(max('outbound')).toBe(1200);
		expect(max('write_off')).toBe(150);
	});

	it('the movement body is Go: type, positive quantity, reason; a blank reference is absent', () => {
		expect(
			logMovementBody({
				type: 'quarantine',
				quantity: 20,
				reason: 'Water damage',
				source_reference: ''
			})
		).toEqual({ type: 'quarantine', quantity: 20, reason: 'Water damage' });
		expect(
			logMovementBody({
				type: 'release_quarantine',
				quantity: 5,
				reason: 'Checked',
				source_reference: 'QC-8'
			})
		).toEqual({
			type: 'release_quarantine',
			quantity: 5,
			reason: 'Checked',
			source_reference: 'QC-8'
		});
	});

	it('whatever changes the count is asked for; only an adjustment says its direction', () => {
		expect(
			['inbound', 'outbound', 'write_off', 'adjustment', 'quarantine', 'release_quarantine'].map(
				needsApproval
			)
		).toEqual([true, true, true, true, false, false]);
		expect(
			stockChangeBody('b1', 'inbound', {
				type: 'inbound',
				quantity: 5,
				reason: 'Found in the rack',
				source_reference: ''
			})
		).toEqual({ batch_id: 'b1', type: 'inbound', quantity: 5, reason: 'Found in the rack' });
		const form = { quantity: 3, reason: 'Count', source_reference: 'GRN-88' };
		expect(
			stockChangeBody('b1', 'adjustment', { ...form, type: 'adjustment', direction: 'down' })
		).toEqual({
			batch_id: 'b1',
			type: 'adjustment',
			direction: 'down',
			quantity: 3,
			reason: 'Count'
		});
		expect(
			stockChangeBody('b1', 'write_off', { ...form, type: 'write_off', direction: 'up' })
		).toEqual({ batch_id: 'b1', type: 'write_off', quantity: 3, reason: 'Count' });
	});

	it('moving units to the right batch is asked for and names that batch', () => {
		const form = { type: 'rebatch' as const, quantity: 3, reason: 'Misread', source_reference: '' };
		expect(needsApproval('rebatch')).toBe(true);
		expect(stockChangeBody('b1', 'rebatch', { ...form, target_batch_id: 'b2' })).toEqual({
			batch_id: 'b1',
			type: 'rebatch',
			target_batch_id: 'b2',
			quantity: 3,
			reason: 'Misread'
		});
		expect(logMovementFormSchema.safeParse(form).success).toBe(false);
		expect(logMovementFormSchema.safeParse({ ...form, target_batch_id: 'b2' }).success).toBe(true);
	});

	it('the form needs a direction for an adjustment', () => {
		const base = { type: 'adjustment', quantity: 3, reason: 'Count', source_reference: '' };
		expect(logMovementFormSchema.safeParse(base).success).toBe(false);
		expect(logMovementFormSchema.safeParse({ ...base, direction: 'up' }).success).toBe(true);
		expect(logMovementFormSchema.safeParse({ ...base, type: 'inbound' }).success).toBe(true);
	});
});

describe('the ledger', () => {
	const names = new Map([[U(5), 'Suresh Yadav']]);
	const nameOf = (id: string) => names.get(id) ?? 'Someone';

	it('stock in reads +, stock out and write-offs read - (whatever sign Go sends), set-aside has none', () => {
		expect(movementLine(m({ type: 'inbound', quantity: 1240 }), nameOf).change).toBe('+1,240');
		expect(movementLine(m({ type: 'outbound', quantity: -300 }), nameOf).change).toBe('−300');
		expect(movementLine(m({ type: 'outbound', quantity: 300 }), nameOf).change).toBe('−300');
		expect(movementLine(m({ type: 'write_off', quantity: 20 }), nameOf).change).toBe('−20');
		expect(movementLine(m({ type: 'quarantine', quantity: 150 }), nameOf).change).toBe('150');
	});

	it('a re-batch and a customer return are signed by which way the stock went', () => {
		expect(movementLine(m({ type: 'rebatch_out', quantity: 5 }), nameOf).change).toBe('−5');
		expect(movementLine(m({ type: 'rebatch_in', quantity: 5 }), nameOf).change).toBe('+5');
		expect(movementLine(m({ type: 'customer_return', quantity: 5 }), nameOf).change).toBe('+5');
	});

	it('a cancelled customer return says so and takes the stock out again', () => {
		const back = movementLine(m({ type: 'customer_return_reversal', quantity: 5 }), nameOf);
		expect([back.label, back.change]).toEqual(['Customer return cancelled', '−5']);
		const held = movementLine(
			m({ type: 'customer_return_quarantine_reversal', quantity: 5 }),
			nameOf
		);
		expect([held.label, held.change]).toEqual(['Held-back return cancelled', '5']);
	});

	it('an adjustment reads + or - by its direction; its quantity stays positive (C-6)', () => {
		expect(
			movementLine(m({ type: 'adjustment', quantity: 4, direction: 'up' }), nameOf).change
		).toBe('+4');
		expect(
			movementLine(m({ type: 'adjustment', quantity: 4, direction: 'down' }), nameOf).change
		).toBe('−4');
	});

	it('a line names what happened, who did it, why, and the stock left on the batch', () => {
		expect(
			movementLine(
				m({
					type: 'write_off',
					quantity: 20,
					quantity_on_hand_after: 1220,
					reason: 'Water damage'
				}),
				nameOf
			)
		).toMatchObject({
			id: U(70),
			label: 'Written off',
			variant: 'danger',
			by: 'Suresh Yadav',
			reason: 'Water damage',
			after: '1,220'
		});
	});

	it('an opening stock LeadKart staff imported names no member', () => {
		expect(
			movementLine(m({ actor_membership_id: undefined, operator_person_id: U(6) }), nameOf).by
		).toBe('LeadKart support');
	});

	it('a line of the product ledger carries its batch number', () => {
		expect(movementLine({ ...m(), batch_number: 'PCM-2211' }, nameOf).batchNumber).toBe('PCM-2211');
		expect(movementLine(m(), nameOf).batchNumber).toBeUndefined();
	});

	it('the order saga lines have a name too', () => {
		expect(movementLine(m({ type: 'reservation', quantity: 40 }), nameOf).label).toBe(
			'Held for an order'
		);
		expect(movementLine(m({ type: 'release', quantity: 40 }), nameOf).label).toBe(
			'Released from an order'
		);
	});
});

describe('forms to Go requests', () => {
	it("the drug schedule is required in the form when the company made it required (before Go's 422)", () => {
		const values = {
			name: 'Paracip 500',
			gst_rate_id: U(300),
			manufacturer: '',
			generic_name: '',
			composition: '',
			storage_condition: '',
			drug_schedule: '',
			product_category: '',
			own_brand: '',
			reorder_level: 0,
			expiry_alert_threshold_days: 90,
			dosage_form: '',
			pack_size: '',
			hsn_code: ''
		};
		const required = withScheduleMode(updateProductFormSchema, 'required').safeParse(values);
		expect(required.success).toBe(false);
		expect(required.error?.issues[0]?.path).toEqual(['drug_schedule']);
		expect(withScheduleMode(updateProductFormSchema, 'optional').safeParse(values).success).toBe(
			true
		);
		expect(withScheduleMode(updateProductFormSchema, undefined).safeParse(values).success).toBe(
			true
		);
		expect(
			withScheduleMode(updateProductFormSchema, 'required').safeParse({
				...values,
				drug_schedule: U(400)
			}).success
		).toBe(true);
	});

	it('a new product: rupees to paise, blanks are absent, the schedule is the picked class', () => {
		expect(
			createProductBody({
				sku: 'PCM-500',
				dosage_form: 'Tablet',
				pack_size: '10 x 10',
				hsn_code: '30049099',
				name: 'Paracip 500',
				gst_rate_id: U(300),
				manufacturer: 'Zenith Remedies',
				generic_name: '',
				composition: '',
				storage_condition: '',
				default_sale_rupees: 45.5,
				drug_schedule: '',
				product_category: 'Analgesic',
				own_brand: '',
				reorder_level: 2000,
				expiry_alert_threshold_days: 90
			})
		).toEqual({
			sku: 'PCM-500',
			dosage_form: 'Tablet',
			pack_size: '10 x 10',
			hsn_code: '30049099',
			name: 'Paracip 500',
			gst_rate_id: U(300),
			manufacturer: 'Zenith Remedies',
			default_sale_rate_paise: 4550,
			product_category: 'Analgesic',
			reorder_level: 2000,
			expiry_alert_threshold_days: 90
		});
	});

	it('an edit sends every editable field; a cleared one is sent blank so it is cleared', () => {
		expect(
			updateProductBody({
				name: 'Paracip 650',
				gst_rate_id: U(300),
				manufacturer: '',
				generic_name: 'Paracetamol',
				composition: '',
				storage_condition: '',
				default_sale_rupees: undefined,
				drug_schedule: U(8),
				product_category: '',
				own_brand: '',
				reorder_level: 0,
				expiry_alert_threshold_days: 60,
				dosage_form: '',
				pack_size: '',
				hsn_code: ''
			})
		).toEqual({
			name: 'Paracip 650',
			gst_rate_id: U(300),
			manufacturer: '',
			generic_name: 'Paracetamol',
			composition: '',
			storage_condition: '',
			drug_schedule: U(8),
			product_category: '',
			reorder_level: 0,
			expiry_alert_threshold_days: 60
		});
	});

	it('an edit fills what an import left missing (fill-only): a blank one is not sent, never cleared', () => {
		const body = updateProductBody({
			name: 'Nemocin 500',
			gst_rate_id: U(300),
			manufacturer: '',
			generic_name: '',
			composition: '',
			storage_condition: '',
			default_sale_rupees: undefined,
			drug_schedule: '',
			product_category: '',
			own_brand: '',
			reorder_level: 0,
			expiry_alert_threshold_days: 60,
			dosage_form: 'Injection',
			pack_size: '',
			hsn_code: '30042019'
		});
		expect(body).toMatchObject({ dosage_form: 'Injection', hsn_code: '30042019' });
		expect(body).not.toHaveProperty('pack_size');
	});

	it('a batch: the printed month and the manufacture day become Go fields, rupees become paise', () => {
		expect(
			addBatchBody({
				batch_number: 'PCM-2211',
				manufacture_date: '2026-03-01',
				expiry_month: '09/2027',
				manufacturer_name: 'Zenith Remedies',
				manufacturing_licence_number: 'HP/MNB/2019/0457',
				mrp_rupees: 52,
				purchase_rupees: 31.25,
				initial_quantity: 1240
			})
		).toEqual({
			batch_number: 'PCM-2211',
			// the start of that day in India, through the one business-clock rule (`businessInstant`)
			manufacture_date: '2026-02-28T18:30:00.000Z',
			expiry_month: '2027-09',
			manufacturer_name: 'Zenith Remedies',
			manufacturing_licence_number: 'HP/MNB/2019/0457',
			mrp_paise: 5200,
			purchase_price_paise: 3125,
			initial_quantity: 1240
		});
	});
});

describe('a medicine an import left incomplete (workbook importer)', () => {
	it('renders a product without HSN as missing, never as an empty string', () => {
		const facts = productFacts(
			product({ hsn_code: null, gst_rate_bps: null, gst_rate_label: undefined })
		);
		const hsn = facts.find((f) => f.label === 'HSN code');
		const gst = facts.find((f) => f.label === 'GST rate');
		// kept in the list, with no value: the description list draws "—"
		expect(hsn).toBeDefined();
		expect(hsn?.value).toBeNull();
		expect(gst?.value).toBeNull();
	});

	it('leaves a missing dosage form or pack size out of its lines, never "null" or an empty "· ·"', () => {
		const p = product({ sku: 'PCM-500', dosage_form: null, pack_size: null });
		expect(productMeta(p)).toBe('PCM-500');
		expect(productRow(p, new Date()).sub).toBe('PCM-500');
	});

	it('opens the medicines a completeness line counts (`?missing=`), a field or a batch field', () => {
		expect(productListParams('medicines', { missing: 'hsn_code' }).missing).toBe('hsn_code');
		expect(productListParams('medicines', { missing: 'batch.expiry_date' }).missing).toBe(
			'batch.expiry_date'
		);
		// a value Go would refuse (400 invalid_missing_filter) is read as absent
		expect(productFilterAccept.missing('batch.colour')).toBe(false);
		expect(productFilterAccept.missing('pack_size')).toBe(true);
		// lane LN: a batch without its number, or with an opening stock still to count in
		expect(productFilterAccept.missing('batch.batch_number')).toBe(true);
		expect(productFilterAccept.missing('batch.opening_stock')).toBe(true);
	});
});

describe('a batch an import left incomplete: filled once (PATCH /inventory/batches/{id}, fill-only)', () => {
	it('asks only for what the batch is missing', () => {
		const b = batchSchema.parse(
			batch({ expiry_month: null, expiry_date: null, mrp_paise: null, manufacturer_name: 'Zenith' })
		);
		expect(batchAsks(b)).toMatchObject({
			expiry: true,
			mrp: true,
			manufacturer_name: false
		});
	});

	it('asks for the purchase price only when the batch misses it, not when the caller may not see it', () => {
		const hidden = batchSchema.parse(
			batch({ purchase_price_paise: undefined, missing_fields: [] })
		);
		expect(batchAsks(hidden).purchase_price).toBe(false);
		const missing = batchSchema.parse(
			batch({
				purchase_price_paise: undefined,
				missing_fields: [{ field: 'purchase_price', blocks: [] }]
			})
		);
		expect(batchAsks(missing).purchase_price).toBe(true);
	});

	it('sends what was filled in, as Go fields; a blank one is not sent', () => {
		const values = fillBatchFormSchema.parse({
			expiry_month: '09/2027',
			manufacture_date: '',
			manufacturer_name: '',
			manufacturing_licence_number: '',
			mrp_rupees: 52
		});
		expect(fillBatchBody(values)).toEqual({ expiry: '2027-09', mrp_paise: 5200 });
	});

	it('a printed month it cannot read is an error, never sent', () => {
		const out = fillBatchFormSchema.safeParse({ expiry_month: '13/27' });
		expect(out.success).toBe(false);
	});
});

// lane LN (BFF 5ac): an import may land a batch without a number; Go names it by its source key until it has one
describe('batchName', () => {
	it('a batch is named by its number; a numberless one by the workbook row it came from', () => {
		expect(batchName({ batch_number: 'PCM2211', source_key: 'B7' })).toBe('PCM2211');
		expect(batchName({ batch_number: null, source_key: 'B7' })).toBe('B7');
		expect(batchName({ batch_number: null, source_key: null })).toBe('without a number');
		expect(batchName({ batch_number: null })).toBe('without a number');
	});
});

describe('batchFillable', () => {
	it('a batch whose only gap is its opening stock is counted in with a stock change, never filled', () => {
		expect(batchFillable({ missing_fields: [{ field: 'opening_stock', blocks: [] }] })).toBe(false);
		expect(
			batchFillable({
				missing_fields: [
					{ field: 'opening_stock', blocks: [] },
					{ field: 'batch_number', blocks: ['selling'] }
				]
			})
		).toBe(true);
		expect(batchFillable({ missing_fields: [] })).toBe(false);
	});
});
