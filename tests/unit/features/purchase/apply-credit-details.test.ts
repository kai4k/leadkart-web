/**
 * Apply credit on the Purchase records: a payment with money on account, an opening credit and a note with no bill offer
 * "Apply credit" as the footer's one primary, and list what they were set against; a bill and a bill that owes list what
 * paid them. A reader who may not record sees the lists and no action. The queries are stand-ins; the panes are real.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/features/purchase/queries.ts', async (importOriginal) =>
	(await import('./purchase-queries-stand-in.ts')).queriesStub(
		await importOriginal<{ purchaseKeys: unknown }>()
	)
);
vi.mock('#lib/features/purchase/queries', async (importOriginal) =>
	(await import('./purchase-queries-stand-in.ts')).queriesStub(
		await importOriginal<{ purchaseKeys: unknown }>()
	)
);
vi.mock('#lib/features/credit/queries.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...(await import('./purchase-queries-stand-in.ts')).creditQueriesStub()
}));
vi.mock('#lib/features/users/index.ts', async () =>
	(await import('./purchase-queries-stand-in.ts')).membersStub()
);
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) =>
			p.some((x) => (globalThis as never as { __held: Set<string> }).__held.has(x)),
		can: (x: string) => (globalThis as never as { __held: Set<string> }).__held.has(x),
		principal: { membershipId: 'me' }
	}
}));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import { P } from '#lib/features/auth/index.ts';
import BillDetail from '#lib/features/purchase/components/BillDetail.svelte';
import DebitNoteDetail from '#lib/features/purchase/components/DebitNoteDetail.svelte';
import OpeningPayableDetail from '#lib/features/purchase/components/OpeningPayableDetail.svelte';
import PaymentDetail from '#lib/features/purchase/components/PaymentDetail.svelte';
import {
	fakeDebitNote,
	fakeOpeningPayable,
	fakePurchaseBill,
	fakePurchasePayment
} from '../../../support/fake/vitest.ts';
import { button, cleanup, mountIn, resetWorld, world } from './purchase-queries-stand-in.ts';
import { openDialog, shown, until } from '../../helpers/wait.ts';

const g = globalThis as never as { __held: Set<string> };
const hold = (...perms: string[]) => {
	world.held = new Set(perms);
	g.__held = world.held;
};
beforeEach(() => {
	resetWorld();
	g.__held = world.held;
	world.data.applications = [];
	world.data.owingBills = [];
});
afterEach(cleanup);

const ID = '00000000-0000-4000-8000-000000000001';
const SUP = '00000000-0000-4000-8000-0000000000aa';
const WRITER = [P.purchasePaymentsRead, P.purchasePaymentsRecord, P.purchaseBillsRead];
const listed = (heading: string) =>
	[...document.querySelectorAll('[data-testid="credit-applications"]')].find((s) =>
		(s.textContent ?? '').includes(heading)
	);

describe('a supplier payment', () => {
	const payment = (over: Record<string, unknown> = {}) =>
		fakePurchasePayment({
			id: ID,
			number: 'PAY-0007',
			supplier_id: SUP,
			supplier_name: 'Alpha Labs',
			on_account_paise: 50_000,
			cancelled_at: null,
			...over
		});

	it('with money on account offers Apply credit as the one primary, and lists what it was set against', async () => {
		hold(...WRITER);
		world.data.payment = payment();
		mountIn(PaymentDetail, { id: ID });
		await shown('[data-testid="credit-applications"]', 'Set against');
		const primary = button(document.body, 'Apply credit')!;
		expect(primary).toBeDefined();
		// Cancel payment at the start, Apply credit the one primary
		expect(
			[...document.querySelectorAll('[data-part="footer"] button')].map((b) =>
				b.textContent?.trim()
			)
		).toEqual(['Cancel payment', 'Apply credit']);
		primary.click();
		const sheet = await openDialog('Apply credit');
		expect(sheet.textContent).toContain('Payment PAY-0007 · Alpha Labs · ₹500.00 to apply');
	});

	it('used up offers no Apply credit', async () => {
		hold(...WRITER);
		world.data.payment = payment({ on_account_paise: 0 });
		mountIn(PaymentDetail, { id: ID });
		await shown('[data-testid="credit-applications"]', 'Set against');
		expect(button(document.body, 'Apply credit')).toBeUndefined();
	});

	it('a reader who may not record sees the list and no action', async () => {
		hold(P.purchasePaymentsRead);
		world.data.payment = payment();
		mountIn(PaymentDetail, { id: ID });
		await shown('[data-testid="credit-applications"]', 'Set against');
		expect(button(document.body, 'Apply credit')).toBeUndefined();
	});

	it('someone who may not read payments gets no list', async () => {
		hold(P.purchaseBillsRead);
		world.data.payment = payment();
		mountIn(PaymentDetail, { id: ID });
		await until(() => expect(document.body.textContent).toContain('PAY-0007'));
		expect(document.querySelector('[data-testid="credit-applications"]')).toBeNull();
	});
});

describe('an opening balance', () => {
	const opening = (over: Record<string, unknown>) =>
		fakeOpeningPayable({
			id: ID,
			supplier_id: SUP,
			supplier_name: 'Alpha Labs',
			number: '',
			missing_fields: [],
			...over
		});

	it('a credit offers Apply credit and lists where it went', async () => {
		hold(...WRITER);
		world.data.openingPayable = opening({
			kind: 'on_account',
			open_paise: -80_000,
			outstanding_paise: -80_000
		});
		mountIn(OpeningPayableDetail, { id: ID });
		await shown('[data-testid="credit-applications"]', 'Set against');
		button(document.body, 'Apply credit')!.click();
		const sheet = await openDialog('Apply credit');
		expect(sheet.textContent).toContain('Opening balance · Alpha Labs · ₹800.00 to apply');
	});

	it('a bill that owes lists what paid it and offers no Apply credit', async () => {
		hold(...WRITER);
		world.data.openingPayable = opening({
			kind: 'bill',
			open_paise: 30_000,
			outstanding_paise: 30_000
		});
		mountIn(OpeningPayableDetail, { id: ID });
		await shown('[data-testid="credit-applications"]', 'Paid by');
		expect(button(document.body, 'Apply credit')).toBeUndefined();
		expect(listed('Set against')).toBeUndefined();
	});
});

describe('a return', () => {
	const note = (over: Record<string, unknown>) =>
		fakeDebitNote({
			id: ID,
			number: 'DN-0003',
			supplier_id: SUP,
			supplier_name: 'Alpha Labs',
			supplier_credit_ref: 'CN-1',
			lines: [],
			failure: undefined,
			stalled: false,
			...over
		});

	it('an issued note with no bill and credit left offers Apply credit', async () => {
		hold(...WRITER);
		world.data.debitNote = note({
			status: 'issued',
			bill_id: undefined,
			unapplied_paise: 12_000
		});
		mountIn(DebitNoteDetail, { id: ID });
		await shown('[data-testid="credit-applications"]', 'Set against');
		button(document.body, 'Apply credit')!.click();
		const sheet = await openDialog('Apply credit');
		expect(sheet.textContent).toContain('Return DN-0003 · Alpha Labs · ₹120.00 to apply');
	});

	it('a note with a bill, a pending one and a used-up one offer no Apply credit', async () => {
		hold(...WRITER);
		for (const over of [
			{ status: 'issued', bill_id: ID, unapplied_paise: 0 },
			{ status: 'pending', bill_id: undefined, unapplied_paise: 0 },
			{ status: 'issued', bill_id: undefined, unapplied_paise: 0 }
		]) {
			cleanup();
			world.data.debitNote = note(over);
			mountIn(DebitNoteDetail, { id: ID });
			await until(() => expect(document.body.textContent).toContain('DN-0003'));
			expect(button(document.body, 'Apply credit')).toBeUndefined();
		}
	});
});

describe('a bill', () => {
	it('lists what paid it, and the bill itself offers no Apply credit', async () => {
		hold(...WRITER);
		world.data.bill = fakePurchaseBill({
			id: ID,
			number: 'PB-1',
			supplier_name: 'Alpha Labs',
			review: 'ok',
			outstanding_paise: 50_000,
			lines: [],
			created_by_membership_id: '00000000-0000-4000-8000-0000000000dd'
		} as never);
		mountIn(BillDetail, { id: ID });
		await shown('[data-testid="credit-applications"]', 'Paid by');
		expect(button(document.body, 'Apply credit')).toBeUndefined();
	});
});
