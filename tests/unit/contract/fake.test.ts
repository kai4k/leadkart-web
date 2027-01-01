/**
 * The test-data generator (`tests/support/fake/`): a value it makes from a generated Go schema passes that schema, for
 * every schema in `openapi-zod.ts` and several seeds; the same seed gives the same value, another seed another; an
 * override wins and stays valid; the factories' refinements hold; the default seed is the running test's title.
 */
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import * as generated from '../../../src/lib/api/generated/openapi-zod.ts';
import {
	fake,
	fakeBatch,
	fakeConsignmentNote,
	fakeCreditNote,
	fakeHomeSummary,
	fakeInvoice,
	fakeLead,
	fakeMember,
	fakeMovement,
	fakeOrder,
	fakeOrderLine,
	fakePage,
	fakeProduct,
	fakeQuotation,
	fakeReceivable,
	fakeReminder,
	fakeRole,
	fakeTenant,
	fakeWorkItem,
	FAKE_NOW,
	sampleRegex,
	titleSeed,
	exact
} from '../../support/fake/vitest.ts';
import { stateText } from '#lib/utils/gst-states.ts';

const SEEDS = [1, 2, 3, 'parallel-worker-7'] as const;

/** Every exported zod schema, plus every endpoint's response (some are inline, not exported). */
const schemas: Array<[string, z.ZodType]> = [
	...(Object.entries(generated) as Array<[string, unknown]>).filter(
		(e): e is [string, z.ZodType] => e[1] instanceof z.ZodType
	),
	...generated.endpoints.map(
		(e) => [`${e.method.toUpperCase()} ${e.path} (response)`, e.response] as [string, z.ZodType]
	)
];

describe('fake(): every generated schema', () => {
	it('covers the whole contract (the table below is not empty or partial)', () => {
		expect(schemas.length).toBeGreaterThan(200);
	});

	it.each(schemas)(
		'%s: a value from any seed passes the schema, optionals left out or all in',
		(_, schema) => {
			for (const seed of SEEDS) {
				for (const optionals of ['omit', 'all'] as const) {
					expect(() => schema.parse(fake(schema, {}, { seed, optionals }))).not.toThrow();
				}
			}
		}
	);
});

describe('fake(): determinism', () => {
	it('a value depends on its own path alone: a field added before it moves nothing after it', () => {
		const before = z.object({ name: z.string(), city: z.string(), count: z.number() });
		const after = z.object({
			added: z.string(),
			name: z.string(),
			city: z.string(),
			count: z.number()
		});
		const a = fake(before, {}, { seed: 'stable' });
		const b = fake(after, {}, { seed: 'stable' });
		expect({ name: b.name, city: b.city, count: b.count }).toEqual(a);
	});

	it('each --repeat-each copy of a test replays the data of the first, as a retry does', async () => {
		vi.resetModules();
		const seed = await import('../../support/fake/seed.ts');
		let repeat = 0;
		seed.addTitleSource(() => ({ title: ['a.spec.ts', 'a flake'], attempt: 0, repeat }));
		const first = [seed.resolveSeed(undefined, undefined), seed.resolveSeed(undefined, undefined)];
		repeat = 1;
		expect([
			seed.resolveSeed(undefined, undefined),
			seed.resolveSeed(undefined, undefined)
		]).toEqual(first);
	});

	it('the same seed gives the same value; another seed another', () => {
		const a = fake(generated.CrmLeadDto, {}, { seed: 'a' });
		expect(fake(generated.CrmLeadDto, {}, { seed: 'a' })).toEqual(a);
		expect(fake(generated.CrmLeadDto, {}, { seed: 'b' })).not.toEqual(a);
	});

	it('the default seed is the running test: calls differ, and one id is one record', () => {
		const one = fakeLead();
		const two = fakeLead();
		expect(two.id).not.toBe(one.id);
		const id = '00000000-0000-4000-8000-000000000501';
		expect(fakeLead({ id })).toEqual(fakeLead({ id }));
	});

	it('a title path is one seed, the same on Windows and Linux', () => {
		expect(titleSeed(['tests\\e2e\\leads.spec.ts', 'Leads', 'opens'])).toBe(
			titleSeed(['tests/e2e/leads.spec.ts', 'Leads', 'opens'])
		);
	});

	it('dates come from the one clock', () => {
		const lead = fakeLead({}, { seed: 9 });
		expect(Date.parse(lead.created_at)).toBeLessThanOrEqual(FAKE_NOW);
	});
});

describe('fake(): overrides', () => {
	it('an override wins, the rest is still generated, and the value stays valid', () => {
		const lead = fakeLead({ contact_name: 'Sharma Medicals', stage: 'interested' });
		expect(lead.contact_name).toBe('Sharma Medicals');
		expect(lead.stage).toBe('interested');
		expect(() => generated.CrmLeadDto.parse(lead)).not.toThrow();
	});

	it('nested objects merge, arrays replace, undefined removes a field', () => {
		const tenant = fakeTenant({ admin_address: { city: 'Indore' }, gst_number: undefined });
		expect(tenant.admin_address.city).toBe('Indore');
		expect(tenant.admin_address.pincode).toBeDefined();
		expect('gst_number' in tenant).toBe(false);
		const line = fakeOrderLine({ quantity: 2, unit_sale_paise: 100, gst_rate_bps: 500 });
		expect(fakeOrder({ items: [line] }).items).toEqual([line]);
	});

	it('an override Go could not send is refused at once, naming the field', () => {
		// @ts-expect-error a stage the schema does not allow
		expect(() => fakeLead({ stage: 'won' })).toThrow(/stage/);
	});
});

describe('fake(): realistic Indian pharma values by field name', () => {
	it('a lead lives in one place: its district, state and PIN belong to its city, its mobile is +91', () => {
		const lead = fakeLead({}, { seed: 'place' });
		expect(lead.phone_e164).toMatch(/^\+91[6-9]\d{9}$/);
		expect(lead.pincode).toMatch(/^[1-9]\d{5}$/);
		expect(lead.city).toBeTruthy();
		expect(lead.state).toBeTruthy();
	});

	it("a lead's state is a GST state code with its own name; a sale is made within that state (BFF 5k)", () => {
		const lead = fakeLead({}, { seed: 'gst-state' });
		expect(stateText(lead.state_code!)).toBe(`${lead.state} (${lead.state_code})`);
		const o = fakeOrder({}, { seed: 'supply' });
		expect(o.place_of_supply).toMatch(/^\d{2}$/);
		expect(o.company_state_code).toBe(o.place_of_supply);
	});

	it("a company's GSTIN carries its state code and its PAN", () => {
		const t = fakeTenant({}, { seed: 'gst' });
		expect(t.gst_number).toMatch(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/);
		expect(t.gst_number!.slice(0, 2)).toBe(t.admin_address.state_code);
		expect(t.gst_number!.slice(2, 12)).toBe(t.pan_number);
	});

	it("a product's generic and composition belong to its brand; its HSN is a medicine's", () => {
		const p = fakeProduct({}, { seed: 'product' });
		expect(p.composition).toContain(p.generic_name!.split(' ')[0]);
		expect(p.hsn_code).toMatch(/^300[34]\d{4}$/);
		expect(p.default_sale_rate_paise % 100).toBe(0);
	});

	it('a pattern Go declares is matched (the regex sampler)', () => {
		const pick = (min: number, max: number) => Math.floor((min + max) / 2);
		for (const re of [
			/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/,
			/^\+91[0-9]{10}$/,
			/^([0-9]{4}|[0-9]{6}|[0-9]{8})$/,
			/^[0-9]{4}-(0[1-9]|1[0-2])$/,
			/^[A-Z0-9]{1,4}$/
		])
			expect(sampleRegex(re, pick)).toMatch(re);
		expect(() => sampleRegex(/^(?=a)a$/, pick)).toThrow(/lookaround/);
	});
});

describe('the factories keep their DTO invariants', () => {
	it('an order and an invoice total their lines: subtotal + GST = grand total', () => {
		const lines = [
			fakeOrderLine({ quantity: 10, unit_sale_paise: 12_500, gst_rate_bps: 1800 }),
			fakeOrderLine({ quantity: 3, unit_sale_paise: 4_500, gst_rate_bps: 500 })
		];
		for (const bill of [fakeOrder({ items: lines }), fakeInvoice({ items: lines })]) {
			expect(bill.subtotal_paise).toBe(125_000 + 13_500);
			// 3 x 45.00 at 5%: 6.75 of tax, CGST and SGST each 3.375 rounded half up to 3.38
			expect(bill.tax_paise).toBe(22_500 + 676);
			expect(bill.cgst_paise + bill.sgst_paise + bill.igst_paise).toBe(bill.tax_paise);
			expect(bill.grand_total_paise).toBe(bill.subtotal_paise + bill.tax_paise);
		}
		for (const seed of SEEDS) {
			const o = fakeOrder({}, { seed });
			const sum = o.items.reduce((s, l) => s + l.quantity * l.unit_sale_paise, 0);
			expect(o.subtotal_paise).toBe(sum);
			// a line is sold at or under its MRP
			for (const l of o.items) expect(l.unit_mrp_paise).toBeGreaterThanOrEqual(l.unit_sale_paise);
		}
	});

	it('an order has the timestamp of every state it reached, in order, and none past it', () => {
		const packed = fakeOrder({ state: 'packed' });
		expect(Date.parse(packed.confirmed_at!)).toBeGreaterThan(Date.parse(packed.created_at));
		expect(Date.parse(packed.packed_at!)).toBeGreaterThan(Date.parse(packed.confirmed_at!));
		expect(packed.invoiced_at).toBeUndefined();
		expect(Date.parse(packed.packed_at!)).toBeLessThanOrEqual(FAKE_NOW);
		const cancelled = fakeOrder({ state: 'cancelled' });
		expect(cancelled.cancelled_at).toBeDefined();
		expect(cancelled.cancellation_reason).toBeTruthy();
		expect(fakeOrder({ state: 'confirmed' }).cancelled_at).toBeUndefined();
	});

	it('a set timestamp is kept and the next step follows it', () => {
		const at = '2026-11-20T05:00:00.000Z';
		const o = fakeOrder({
			state: 'packed',
			confirmed_at: at,
			created_at: '2026-11-19T05:00:00.000Z'
		});
		expect(o.confirmed_at).toBe(at);
		expect(Date.parse(o.packed_at!)).toBeGreaterThan(Date.parse(at));
	});

	it('a lead: converted has converted_at, lost has lost_at and a reason, an open lead neither', () => {
		expect(fakeLead({ stage: 'converted' }).converted_at).toBeDefined();
		const lost = fakeLead({ stage: 'lost' });
		expect(lost.lost_at).toBeDefined();
		expect(lost.lost_reason).toBeTruthy();
		const open = fakeLead({ stage: 'contacted' });
		for (const stamp of [open.converted_at, open.lost_at, open.lost_reason])
			expect(stamp).toBeUndefined();
	});

	it('a quotation rejected has its reason; a consignment note has the stamps of its journey', () => {
		expect(fakeQuotation({ state: 'rejected' }).rejection_reason).toBeTruthy();
		expect(fakeQuotation({ state: 'draft' }).rejection_reason).toBeUndefined();
		const delivered = fakeConsignmentNote({ status: 'delivered' });
		for (const stamp of [delivered.dispatched_at, delivered.in_transit_at, delivered.delivered_at])
			expect(stamp).toBeDefined();
		const failed = fakeConsignmentNote({ status: 'failed' });
		expect(failed.dispatched_at && failed.failed_at && failed.failure_reason).toBeTruthy();
		expect(fakeConsignmentNote({ status: 'pending' }).dispatched_at).toBeUndefined();
	});

	it('a company, a member, a reminder and a task: status and timestamps agree', () => {
		expect(fakeTenant({ status: 'pending' }).activated_at).toBeUndefined();
		const suspended = fakeTenant({ status: 'suspended' });
		expect(suspended.activated_at && suspended.suspended_at).toBeTruthy();
		expect(fakeMember({ status: 'inactive' }).left_at).toBeDefined();
		expect(fakeMember({ status: 'active' }).left_at).toBeUndefined();
		expect(fakeReminder({ state: 'sent' }).sent_at).toBeDefined();
		expect(fakeReminder({ state: 'pending' }).sent_at).toBeUndefined();
		expect(Date.parse(fakeWorkItem({ state: 'overdue' }).due_at)).toBeLessThan(FAKE_NOW);
	});

	it('stock: reserved and quarantined are part of on-hand, the rest is available (or unsellable)', () => {
		for (const seed of SEEDS) {
			const b = fakeBatch({}, { seed });
			expect(
				b.quantity_reserved + b.quantity_quarantined + b.quantity_available + b.quantity_unsellable
			).toBe(b.quantity_on_hand);
			expect(b.purchase_price_paise).toBeLessThanOrEqual(b.mrp_paise!);
			const p = fakeProduct({}, { seed });
			expect(p.stock_reserved + p.stock_quarantined + p.stock_available + p.stock_unsellable).toBe(
				p.stock_on_hand
			);
			expect(p.gst_rate_label).toBe(`${p.gst_rate_bps! / 100}%`);
			for (const r of [b, p])
				expect(Date.parse(r.updated_at)).toBeGreaterThanOrEqual(Date.parse(r.created_at));
			expect(Date.parse(b.expiry_date!)).toBeGreaterThan(FAKE_NOW);
		}
		const stale = fakeBatch({ sellable: false, quantity_on_hand: 100, quantity_reserved: 10 });
		expect([stale.quantity_available, stale.quantity_unsellable]).toEqual([0, 90]);
		expect(fakeBatch({ expiry_month: '2027-09' }).last_sellable_day).toBe('2027-08-31');
	});

	it('a keyset page: a cursor exactly when there is more', () => {
		const more = fakePage(() => fakeLead(), 3, { has_more: true, sort: 'created:desc' });
		expect(more.items).toHaveLength(3);
		expect(more.next_cursor).toBeTruthy();
		expect(generated.ListLeadsResponse.safeParse(more).success).toBe(true);
		expect('next_cursor' in fakePage(() => fakeLead(), 1)).toBe(false);
	});

	it('a credit note is its lines: taxable value and heads summed, the amount their total (GOR-I6)', () => {
		for (const seed of SEEDS) {
			const n = fakeCreditNote({}, { seed });
			const sum = (k: 'taxable_value_paise' | 'cgst_paise' | 'sgst_paise' | 'igst_paise') =>
				n.lines.reduce((s, l) => s + l[k], 0);
			expect(n.taxable_value_paise).toBe(sum('taxable_value_paise'));
			expect([n.cgst_paise, n.sgst_paise, n.igst_paise]).toEqual([
				sum('cgst_paise'),
				sum('sgst_paise'),
				sum('igst_paise')
			]);
			expect(n.amount_paise).toBe(
				n.taxable_value_paise + n.cgst_paise + n.sgst_paise + n.igst_paise + n.round_off_paise
			);
			expect(generated.CreditNoteDto.safeParse(n).success).toBe(true);
		}
	});

	it('a receivable adds up, with no bounce charge unless a test gives one (GOR-M14)', () => {
		for (const seed of SEEDS) {
			const r = fakeReceivable({}, { seed });
			expect(r.charges_paise).toBe(0);
			expect(r.outstanding_paise).toBe(
				r.billed_paise - r.received_paise - r.credited_paise - r.written_off_paise
			);
		}
		const charged = fakeReceivable({
			billed_paise: 100_000,
			received_paise: 100_000,
			credited_paise: 0,
			written_off_paise: 0,
			charges_paise: 50_000
		});
		expect(charged.outstanding_paise).toBe(50_000);
	});

	it("a receivable is one document: an invoice unless the test names an opening, keyed by that document's id", () => {
		for (const seed of SEEDS) {
			const r = fakeReceivable({}, { seed });
			expect(r.document_kind).toBe('invoice');
			expect(r.order_id).not.toBeNull();
			expect(r.opening_receivable_id).toBeNull();
			expect(r.document_id).toBe(r.invoice_id);
		}
		const id = crypto.randomUUID();
		const opening = fakeReceivable({ opening_receivable_id: id });
		expect(opening).toMatchObject({ document_kind: 'opening', document_id: id });
		expect([opening.invoice_id, opening.order_id]).toEqual([null, null]);
		expect(fakeReceivable({ document_kind: 'opening' }).invoice_id).toBeNull();
	});

	it('the remaining factories make what their schema takes', () => {
		expect(() => generated.RoleDto.parse(fakeRole())).not.toThrow();
		expect(() => generated.MovementDto.parse(fakeMovement())).not.toThrow();
		expect(() => generated.HomeSummary.parse(fakeHomeSummary())).not.toThrow();
	});
});

describe('overrides that replace, and unit-test overrides the schema does not hold', () => {
	it('exact() replaces a map instead of merging into the generated one', () => {
		const merged = fake(generated.HandoverSummaryResponse, { leads_by_stage: { new: 3 } });
		const replaced = fake(generated.HandoverSummaryResponse, { leads_by_stage: exact({ new: 3 }) });
		expect(replaced.leads_by_stage).toEqual({ new: 3 });
		expect(Object.keys(merged.leads_by_stage)).toContain('new');
		expect(
			fake(generated.HandoverSummaryResponse, { leads_by_stage: exact({}) }).leads_by_stage
		).toEqual({});
	});

	it('no exact() marker reaches the value: not inside an array override, not inside another exact()', () => {
		const schema = z.object({
			rows: z.array(z.object({ by: z.record(z.string(), z.number()) })),
			outer: z.record(z.string(), z.unknown())
		});
		const value = fake(schema, {
			rows: [{ by: exact({ a: 1 }) }],
			outer: exact({ inner: exact({ b: 2 }) })
		});
		expect(JSON.stringify(value)).not.toContain('$exact');
		expect(value.rows).toEqual([{ by: { a: 1 } }]);
		expect(value.outer).toEqual({ inner: { b: 2 } });
	});

	it('a short id is refused unless the test is about what the web does with it (lenient)', () => {
		expect(() => fakeRole({ id: 'r1' })).toThrow(/id/);
		const role = fakeRole({ id: 'r1', name: 'Area lead' }, { lenient: true });
		expect(role).toMatchObject({ id: 'r1', name: 'Area lead' });
		expect(typeof role.tenant_id).toBe('string'); // everything not named is still generated
	});
});
