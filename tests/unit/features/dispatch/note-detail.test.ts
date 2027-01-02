/** One consignment note: recording its e-way bill, and each step it offers reaching Go. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { until } from '../../helpers/wait.ts';

const h = vi.hoisted(() => ({
	note: undefined as unknown,
	order: undefined as unknown,
	again: vi.fn().mockResolvedValue(null),
	record: vi.fn().mockResolvedValue(null),
	transit: vi.fn().mockResolvedValue(null),
	amend: vi.fn().mockResolvedValue(null),
	correct: vi.fn().mockResolvedValue(null),
	delivered: vi.fn().mockResolvedValue(null)
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: () => true,
		can: () => true,
		principal: { membershipId: 'me' },
		capabilities: { effective_permissions: [], is_super_user: false },
		inTenantContext: false
	}
}));
vi.mock('#lib/features/dispatch/queries', () => {
	const mutation = (fn: ReturnType<typeof vi.fn>) => () => ({
		mutate: fn,
		mutateAsync: fn,
		reset: () => {},
		isPending: false,
		error: null
	});
	return {
		consignmentNoteQuery: () => ({
			data: h.note,
			isPending: false,
			isError: false,
			error: null,
			refetch: () => {}
		}),
		recordEwayBillMutation: mutation(h.record),
		markDispatchedMutation: mutation(vi.fn()),
		markInTransitMutation: mutation(h.transit),
		markDeliveredMutation: mutation(h.delivered),
		markFailedMutation: mutation(vi.fn()),
		redispatchMutation: mutation(h.again),
		amendShipmentMutation: mutation(h.amend),
		correctStatusMutation: mutation(h.correct)
	};
});
vi.mock('#lib/features/orders/index.ts', () => ({
	orderQuery: () => ({ data: h.order }),
	invoiceQuery: () => ({ data: undefined }),
	creditNotesQuery: () => ({ data: undefined }),
	loadCreditNoteSheet: () => import('../../stubs/PropsJson.svelte')
}));
vi.mock('#lib/features/documents/index.ts', () => ({
	loadDocumentActions: () => import('../../stubs/PropsJson.svelte')
}));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import { ValidationError } from '#lib/api/api-errors.ts';
import ConsignmentNoteDetail from '#lib/features/dispatch/components/ConsignmentNoteDetail.svelte';
import { fakeConsignmentNote } from '../../../support/fake/vitest.ts';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});
beforeEach(() => {
	vi.clearAllMocks();
	h.order = undefined;
});

const render = (over: Record<string, unknown>) => {
	h.note = { ...fakeConsignmentNote(), ...over };
	component = mount(ConsignmentNoteDetail, { target: document.body, props: { id: 'n1' } });
	flushSync();
};
const button = (label: string) =>
	[...document.querySelectorAll('button')].findLast((b) => b.textContent?.trim() === label);

describe('ConsignmentNoteDetail', () => {
	it('shows the e-way bill and saves a change of it', async () => {
		render({
			status: 'dispatched',
			eway_bill: {
				number: '123456789012',
				date: '2026-01-01',
				valid_until: '2026-01-03',
				vehicle_number: 'KA01AB1234',
				transporter_name: 'BlueLine'
			}
		});
		expect(document.body.textContent).toContain('KA01AB1234');
		expect(document.body.textContent).toContain('BlueLine');

		button('Change e-way bill')!.click();
		await until(() => Boolean(button('Save')));
		button('Save')!.click();
		await until(() => h.record.mock.calls.length > 0);
		expect(h.record).toHaveBeenCalledWith({
			id: 'n1',
			body: expect.objectContaining({ number: '123456789012', vehicle_number: 'KA01AB1234' })
		});
	});

	it('says why an e-way bill dated ahead or run out is refused', async () => {
		h.record.mockRejectedValueOnce(new ValidationError({}, 422, 'the e-way bill has expired'));
		render({
			status: 'dispatched',
			eway_bill: { number: '123456789012', date: '2026-01-01', valid_until: '2026-01-03' }
		});
		button('Change e-way bill')!.click();
		await until(() => Boolean(button('Save')));
		button('Save')!.click();
		await until(() =>
			expect(document.body.textContent).toContain('dated in the future or already run out')
		);
	});

	it('marks a dispatched note in transit', async () => {
		render({ status: 'dispatched' });
		button('Mark in transit')!.click();
		await until(
			() => document.querySelectorAll('[role="alertdialog"], [role="dialog"]').length > 0
		);
		button('Mark in transit')!.click();
		await until(() => h.transit.mock.calls.length > 0);
		expect(h.transit).toHaveBeenCalledWith({ id: 'n1', commandId: expect.any(String) });
	});

	it('marks a note in transit delivered', async () => {
		render({ status: 'in_transit' });
		button('Mark delivered')!.click();
		await until(
			() => document.querySelectorAll('[role="alertdialog"], [role="dialog"]').length > 0
		);
		button('Mark delivered')!.click();
		await until(() => h.delivered.mock.calls.length > 0);
		expect(h.delivered).toHaveBeenCalledWith({ id: 'n1', commandId: expect.any(String) });
	});

	it('offers both ways out of a failed delivery while the order is still dispatched', () => {
		h.order = { state: 'dispatched' };
		render({ status: 'failed' });
		expect(button('Dispatch again')).toBeDefined();
		expect(button('Goods received back')).toBeDefined();
	});

	it('offers neither once the order was cancelled', () => {
		h.order = { state: 'cancelled' };
		render({ status: 'failed' });
		expect(button('Dispatch again')).toBeUndefined();
		expect(button('Goods received back')).toBeUndefined();
	});

	const type = (name: string, value: string) => {
		const field = document.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
		field.value = value;
		field.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
	};

	it('amends the carrier and docket of a dispatched note, with a reason', async () => {
		render({
			status: 'delivered',
			carrier_name: 'BlueLine',
			docket_number: 'OLD-1',
			dispatched_at: '2026-12-01T10:00:00Z'
		});
		button('Amend carrier or docket')!.click();
		await until(() => Boolean(button('Save')));
		type('docket_number', 'NEW-2');
		type('reason', 'Wrong docket typed');
		button('Save')!.click();
		await until(() => h.amend.mock.calls.length > 0);
		expect(h.amend).toHaveBeenCalledWith({
			id: 'n1',
			body: { carrier_name: 'BlueLine', docket_number: 'NEW-2', reason: 'Wrong docket typed' },
			commandId: expect.any(String)
		});
	});

	it('takes a wrongly recorded status back, and says why it was corrected', async () => {
		render({
			status: 'delivered',
			dispatched_at: '2026-12-01T10:00:00Z',
			correction_reason: 'Marked on the wrong note'
		});
		expect(document.body.textContent).toContain('Marked on the wrong note');
		button('Correct status')!.click();
		await until(() => Boolean(document.querySelector('textarea')));
		type('reason', 'Not delivered yet');
		button('Correct')!.click();
		await until(() => h.correct.mock.calls.length > 0);
		expect(h.correct).toHaveBeenCalledWith({
			id: 'n1',
			body: { from_status: 'delivered', reason: 'Not delivered yet' },
			commandId: expect.any(String)
		});
	});

	it('offers neither before the note was dispatched', () => {
		render({ status: 'failed', dispatched_at: undefined });
		expect(button('Amend carrier or docket')).toBeUndefined();
		expect(button('Correct status')).toBeUndefined();
	});
});
