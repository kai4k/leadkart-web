/**
 * Correcting what was typed wrong (BFF 5bs, 5bt): a batch before its first use, a medicine's HSN code, pack size and
 * dosage form. Only what changed is sent, with a reason; a blank stored value is not asked (the fill forms do that).
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { batchSchema, productSchema } from '#lib/features/inventory/schemas.ts';
import {
	batchCorrectable,
	batchCorrectionBody,
	batchCorrectionInitial,
	createProductBody,
	productCorrectable,
	productCorrectionBody,
	productCorrectionInitial,
	updateProductBody
} from '#lib/features/inventory/view-models.ts';
import { until } from '../../helpers/wait.ts';
import { batch, product } from './inventory-record-factories';

const sent = vi.hoisted(() => [] as unknown[]);

vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
vi.mock('#lib/features/inventory/queries.ts', () => {
	const mutation = () => ({
		isPending: false,
		isError: false,
		error: null,
		mutate: () => {},
		mutateAsync: (v: unknown) => {
			sent.push(v);
			return Promise.resolve(null);
		},
		reset: () => {}
	});
	return { correctBatchMutation: mutation, correctProductMutation: mutation };
});

const { default: CorrectBatchSheet } =
	await import('#lib/features/inventory/components/CorrectBatchSheet.svelte');
const { default: CorrectProductSheet } =
	await import('#lib/features/inventory/components/CorrectProductSheet.svelte');

let component: ReturnType<typeof mount> | undefined;
let target: HTMLElement;
beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
	sent.length = 0;
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

const input = (name: string) => document.querySelector<HTMLInputElement>(`[name="${name}"]`);
function type(name: string, value: string) {
	const el = input(name)!;
	el.value = value;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	el.dispatchEvent(new FocusEvent('blur'));
	flushSync();
}
const submit = (id: string) => document.querySelector<HTMLFormElement>(`#${id}`)!.requestSubmit();

const full = () =>
	batchSchema.parse(
		batch({
			committed: false,
			batch_number: 'PCM2211',
			expiry_month: '2027-03',
			manufacture_date: '2025-03-31T18:30:00Z',
			mrp_paise: 4250,
			manufacturer_name: 'Acme Labs',
			manufacturing_licence_number: null
		})
	);

describe('correcting a batch', () => {
	it('is offered only before the batch is committed', () => {
		expect(batchCorrectable(full())).toBe(true);
		expect(batchCorrectable(batchSchema.parse(batch({ committed: true })))).toBe(false);
	});

	it('starts from what is printed, the manufacture day read in India', () => {
		expect(batchCorrectionInitial(full())).toEqual({
			reason: '',
			batch_number: 'PCM2211',
			expiry_month: '03/2027',
			manufacture_date: '2025-04-01',
			manufacturer_name: 'Acme Labs',
			manufacturing_licence_number: '',
			mrp_rupees: 42.5
		});
	});

	it('sends the reason and only what changed', () => {
		const initial = batchCorrectionInitial(full());
		expect(batchCorrectionBody(initial, { ...initial, reason: 'misread' })).toEqual({
			reason: 'misread'
		});
		expect(
			batchCorrectionBody(initial, {
				...initial,
				reason: 'misread',
				expiry_month: '04/2027',
				manufacture_date: '2025-05-01',
				mrp_rupees: 43
			})
		).toEqual({
			reason: 'misread',
			expiry: '2027-04',
			manufacture_date: '2025-04-30T18:30:00.000Z',
			mrp_paise: 4300
		});
	});

	it('the sheet asks for what the batch has, and sends the change with its reason', async () => {
		const b = full();
		component = mount(CorrectBatchSheet, {
			target,
			props: { open: true, onOpenChange: () => {}, productId: 'p-1', batch: b }
		});
		flushSync();
		expect(input('batch_number')?.value).toBe('PCM2211');
		expect(input('manufacturing_licence_number')).toBeNull();
		type('batch_number', 'PCM2212');
		type('reason', 'Label says 2212');
		submit('batch-correct-form');
		await until(() => expect(sent).toHaveLength(1));
		expect(sent[0]).toMatchObject({
			productId: 'p-1',
			batchId: b.id,
			body: { reason: 'Label says 2212', batch_number: 'PCM2212' }
		});
		expect((sent[0] as { commandId: string }).commandId).toBeTruthy();
	});

	it('refuses a blanked value on its field and sends nothing, other changes included', async () => {
		component = mount(CorrectBatchSheet, {
			target,
			props: { open: true, onOpenChange: () => {}, productId: 'p-1', batch: full() }
		});
		flushSync();
		type('batch_number', 'PCM2212');
		type('manufacturer_name', '');
		type('mrp_rupees', '');
		type('reason', 'Label differs');
		submit('batch-correct-form');
		await until(() => {
			expect(input('manufacturer_name')!.getAttribute('aria-invalid')).toBe('true');
			expect(input('mrp_rupees')!.getAttribute('aria-invalid')).toBe('true');
		});
		expect(document.body.textContent).toContain('This cannot be left empty.');
		expect(sent).toEqual([]);
	});
});

describe('correcting a medicine', () => {
	const made = () =>
		productSchema.parse(product({ hsn_code: '30049099', pack_size: '10 x 10', dosage_form: null }));

	it('is offered when there is a value to correct', () => {
		expect(productCorrectable(made())).toBe(true);
		expect(
			productCorrectable(
				productSchema.parse(product({ hsn_code: null, pack_size: null, dosage_form: null }))
			)
		).toBe(false);
	});

	it('sends the reason and only what changed', () => {
		const initial = productCorrectionInitial(made());
		expect(
			productCorrectionBody(initial, { ...initial, reason: 'wrong', hsn_code: '30042099' })
		).toEqual({ reason: 'wrong', hsn_code: '30042099' });
	});

	it('the sheet asks for the values the medicine has, and sends the change', async () => {
		const p = made();
		component = mount(CorrectProductSheet, {
			target,
			props: { open: true, onOpenChange: () => {}, product: p }
		});
		flushSync();
		expect(input('dosage_form')).toBeNull();
		type('pack_size', '10 x 15');
		type('reason', 'Carton says 15');
		submit('product-correct-form');
		await until(() => expect(sent).toHaveLength(1));
		expect(sent[0]).toMatchObject({
			id: p.id,
			body: { reason: 'Carton says 15', pack_size: '10 x 15' }
		});
	});

	it('refuses a blanked value on its field and sends nothing', async () => {
		component = mount(CorrectProductSheet, {
			target,
			props: { open: true, onOpenChange: () => {}, product: made() }
		});
		flushSync();
		type('pack_size', '');
		type('hsn_code', '30042099');
		type('reason', 'Carton differs');
		submit('product-correct-form');
		await until(() => expect(input('pack_size')!.getAttribute('aria-invalid')).toBe('true'));
		expect(sent).toEqual([]);
	});
});

describe('own brand', () => {
	const base = {
		sku: 'S',
		name: 'N',
		dosage_form: 'Tablet',
		pack_size: '10',
		hsn_code: '3004',
		gst_rate_id: 'g',
		manufacturer: '',
		generic_name: '',
		composition: '',
		storage_condition: '',
		drug_schedule: '',
		product_category: '',
		reorder_level: 0,
		expiry_alert_threshold_days: 90,
		own_brand: '' as '' | 'yes' | 'no'
	};

	it('is sent on create and edit only when said', () => {
		expect(createProductBody(base)).not.toHaveProperty('own_brand');
		expect(createProductBody({ ...base, own_brand: 'yes' })).toHaveProperty('own_brand', true);
		expect(updateProductBody(base)).not.toHaveProperty('own_brand');
		expect(updateProductBody({ ...base, own_brand: 'no' })).toHaveProperty('own_brand', false);
	});
});
