/**
 * Cancelling a wrong supplier payment, and a supplier's credit to apply. A payment is cancelled with a reason (the bills it
 * paid owe again); one cancelled meanwhile closes the dialog, says so and is read again; a cancelled payment is struck
 * through in its list and offers nothing. A supplier's credit shows as a tray, a warning when a bill is overdue, and is
 * not asked for by someone who may read no money. The queries are stand-ins; the panes are real.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'svelte-sonner';
import { ApiError } from '#lib/api/api-errors.ts';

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
import CreditToApply from '#lib/features/credit/components/CreditToApply.svelte';
import PaymentDetail from '#lib/features/purchase/components/PaymentDetail.svelte';
import SupplierDetail from '#lib/features/purchase/components/SupplierDetail.svelte';
import { paymentRow } from '#lib/features/purchase/view-models.ts';
import {
	fakePayable,
	fakePurchasePayment,
	fakePurchaseSupplier,
	fakeSupplierCredits
} from '../../../support/fake/vitest.ts';
import {
	button,
	cleanup,
	mountIn,
	resetWorld,
	sentTo,
	world
} from './purchase-queries-stand-in.ts';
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
});
afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

const ID = '00000000-0000-4000-8000-000000000001';
const SUP = '00000000-0000-4000-8000-0000000000aa';
const WRITER = [P.purchasePaymentsRead, P.purchasePaymentsRecord, P.purchaseBillsRead];
const payment = (over: Record<string, unknown> = {}) =>
	fakePurchasePayment({
		id: ID,
		number: 'PAY-0007',
		supplier_id: SUP,
		supplier_name: 'Alpha Labs',
		on_account_paise: 0,
		cancelled_at: null,
		...over
	});
const refused = (status: number, body: Record<string, unknown>) =>
	ApiError.fromResponse(new Response(null, { status }), body);
const reasonGiven = async (confirm: string) => {
	const dialog = await openDialog(
		'The bills it paid will owe again. The payment keeps its number.'
	);
	const reason = dialog.querySelector<HTMLTextAreaElement>('textarea')!;
	reason.value = 'keyed on the wrong supplier';
	reason.dispatchEvent(new Event('input', { bubbles: true }));
	await until(() => expect(button(dialog, confirm)!.disabled).toBe(false));
	return dialog;
};

describe('cancelling a supplier payment', () => {
	it('asks a reason, sends it, and sits at the footer start while Apply credit stays the primary', async () => {
		hold(...WRITER);
		world.data.payment = payment({ on_account_paise: 50_000 });
		mountIn(PaymentDetail, { id: ID });
		await shown('[data-testid="credit-applications"]', 'Set against');
		const footer = [...document.querySelectorAll('[data-part="footer"] button')];
		expect(footer.map((b) => b.textContent?.trim())).toEqual(['Cancel payment', 'Apply credit']);
		button(document.body, 'Cancel payment')!.click();
		const dialog = await reasonGiven('Cancel payment');
		button(dialog, 'Cancel payment')!.click();
		await until(() => expect(sentTo('cancelPayment')).toHaveLength(1));
		expect(sentTo('cancelPayment')[0]).toEqual({
			id: ID,
			reason: 'keyed on the wrong supplier'
		});
		expect(world.commandIds.cancelPayment![0]).toMatch(/^[0-9a-f-]{36}$/);
	});

	it('already_cancelled closes the dialog and says it was already cancelled', async () => {
		const info = vi.spyOn(toast, 'info').mockImplementation(() => 'x');
		hold(...WRITER);
		world.data.payment = payment();
		world.rejects.cancelPayment = refused(409, { error: 'already_cancelled' });
		mountIn(PaymentDetail, { id: ID });
		await shown('[data-testid="credit-applications"]', 'Set against');
		button(document.body, 'Cancel payment')!.click();
		const dialog = await reasonGiven('Cancel payment');
		button(dialog, 'Cancel payment')!.click();
		await until(() => expect(info).toHaveBeenCalledWith('This was already cancelled.'));
		await until(() => expect(document.querySelector('[role="alertdialog"]')).toBeNull());
	});

	it('a cancelled payment says when and why, and offers nothing', async () => {
		hold(...WRITER);
		world.data.payment = payment({
			cancelled_at: '2026-12-11T10:00:00Z',
			cancel_reason: 'keyed on the wrong supplier',
			on_account_paise: 50_000
		});
		mountIn(PaymentDetail, { id: ID });
		await shown('[data-testid="credit-applications"]', 'Set against');
		const text = document.body.textContent ?? '';
		expect(text).toContain('Cancelled');
		expect(text).toContain('keyed on the wrong supplier');
		expect(document.querySelectorAll('[data-part="footer"] button')).toHaveLength(0);
		expect(button(document.body, 'Undo')).toBeUndefined();
	});

	it('someone who may not record sees no Cancel payment', async () => {
		hold(P.purchasePaymentsRead);
		world.data.payment = payment();
		mountIn(PaymentDetail, { id: ID });
		await shown('[data-testid="credit-applications"]', 'Set against');
		expect(button(document.body, 'Cancel payment')).toBeUndefined();
	});

	it('a cancelled payment is struck through in its list, with a Cancelled pill', () => {
		const row = paymentRow(
			fakePurchasePayment({ cancelled_at: '2026-12-11T10:00:00Z', on_account_paise: 100 }) as never
		);
		expect(row.struck).toBe(true);
		expect(row.badge).toEqual({ label: 'Cancelled', variant: 'neutral' });
		expect(paymentRow(fakePurchasePayment({ cancelled_at: null }) as never).struck).toBeUndefined();
	});
});

describe('a supplier’s credit to apply', () => {
	const fakeCredits = (over: Record<string, unknown> = {}) =>
		fakeSupplierCredits({
			credit_to_apply_paise: 80_000,
			credits: [
				{
					source_kind: 'payment',
					source_id: ID,
					number: 'PAY-0007',
					date: '2026-11-07',
					available_paise: 50_000,
					settling: false
				},
				{
					source_kind: 'opening',
					source_id: SUP,
					number: '',
					date: '2026-04-01',
					available_paise: 30_000,
					settling: false
				}
			],
			...over
		});
	const tray = () => document.querySelector('[data-testid="credit-to-apply"]');

	it('lists each credit with what is left, "Opening credit" for one with no number, and opens the sheet on the one pressed', async () => {
		world.data.partyCredits = fakeCredits();
		mountIn(CreditToApply, {
			side: 'supplier',
			party: { id: SUP, name: 'Alpha Labs' },
			overdue: false,
			canApply: true
		});
		await until(() => expect(tray()).not.toBeNull());
		const text = tray()!.textContent ?? '';
		expect(text).toContain('Credit to apply ₹800.00');
		expect(text).toContain('Payment PAY-0007');
		expect(text).toContain('₹500.00 left');
		expect(text).toContain('Opening credit');
		[...tray()!.querySelectorAll('button')][1]!.click();
		const sheet = await openDialog('Apply credit');
		expect(sheet.textContent).toContain('Opening balance · Alpha Labs · ₹300.00 to apply');
	});

	it('is a warning only when a bill is overdue', async () => {
		world.data.partyCredits = fakeCredits();
		const props = { side: 'supplier', party: { id: SUP, name: 'A' }, canApply: true };
		mountIn(CreditToApply, { ...props, overdue: false });
		await until(() => expect(tray()).not.toBeNull());
		expect(tray()!.textContent).not.toContain('Some bills are overdue');
		cleanup();
		mountIn(CreditToApply, { ...props, overdue: true });
		await until(() => expect(tray()?.textContent).toContain('Some bills are overdue.'));
		expect(tray()!.textContent!.match(/₹800\.00/g)).toHaveLength(1);
	});

	it('draws nothing at zero credit, and no Apply credit for someone who may not record', async () => {
		world.data.partyCredits = fakeCredits({ credit_to_apply_paise: 0, credits: [] });
		mountIn(CreditToApply, {
			side: 'supplier',
			party: { id: SUP, name: 'A' },
			overdue: false,
			canApply: true
		});
		await until(() => expect(document.body.children.length).toBeGreaterThan(0));
		expect(tray()).toBeNull();
		cleanup();
		world.data.partyCredits = fakeCredits();
		mountIn(CreditToApply, {
			side: 'supplier',
			party: { id: SUP, name: 'A' },
			overdue: false,
			canApply: false
		});
		await until(() => expect(tray()).not.toBeNull());
		expect(button(tray()!, 'Apply credit')).toBeUndefined();
	});

	it('the supplier pane shows the tray, with overdue read from its payables; the godown asks for no credits', async () => {
		hold(P.purchaseBillsRead, P.purchasePaymentsRecord);
		world.data.supplier = fakePurchaseSupplier({ id: SUP, name: 'Alpha Labs', missing_fields: [] });
		world.data.partyCredits = fakeCredits();
		world.data.payablesOfSupplier = [fakePayable({ days_past_due: 12 })];
		mountIn(SupplierDetail, { id: SUP });
		await until(() => expect(tray()?.textContent).toContain('Some bills are overdue'));
		expect(document.body.textContent).toContain('Credit to apply');
		cleanup();
		hold(P.purchaseSuppliersManage);
		mountIn(SupplierDetail, { id: SUP });
		await until(() => expect(document.body.textContent).toContain('Alpha Labs'));
		expect(tray()).toBeNull();
	});
});

describe('who recorded a payment', () => {
	it('says LeadKart support when staff recorded it for the company', async () => {
		hold(...WRITER);
		world.data.payment = payment({ created_by_support: true });
		const root = mountIn(PaymentDetail, { id: ID });
		await shown('[data-testid="credit-applications"]', 'Set against');
		expect(root.textContent?.replace(/\s+/g, ' ')).toContain('Recorded by LeadKart support');
	});

	it('names nobody when a member of the company recorded it', async () => {
		hold(...WRITER);
		world.data.payment = payment({ created_by_support: false });
		const root = mountIn(PaymentDetail, { id: ID });
		await shown('[data-testid="credit-applications"]', 'Set against');
		expect(root.textContent).not.toContain('Recorded by');
	});
});
