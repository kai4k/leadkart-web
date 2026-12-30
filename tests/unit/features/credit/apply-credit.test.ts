/**
 * Setting a credit against bills, and undoing it: the apply sheet sends only the lines with an amount, says Go's refusal
 * on the line it names and keeps what was typed; the list of applications strikes an undone one through and asks a
 * reason before an undo. The queries are a stand-in that records what is sent; the sheet and the list are real.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'svelte-sonner';
import { ApiError } from '#lib/api/api-errors.ts';

vi.mock('#lib/features/credit/queries.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...(await import('../purchase/purchase-queries-stand-in.ts')).creditQueriesStub()
}));
vi.mock('#lib/features/users/index.ts', async () =>
	(await import('../purchase/purchase-queries-stand-in.ts')).membersStub()
);
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import ApplyCreditSheet from '#lib/features/credit/components/ApplyCreditSheet.svelte';
import CreditApplications from '#lib/features/credit/components/CreditApplications.svelte';
import { PurchaseCreditApplication } from '#lib/api/generated/index.ts';
import { fake, fakePayable } from '../../../support/fake/vitest.ts';
import {
	button,
	cleanup,
	fieldByLabel,
	lineRows,
	mountIn,
	resetWorld,
	sentTo,
	typeInto,
	world
} from '../purchase/purchase-queries-stand-in.ts';
import { openDialog, until } from '../../helpers/wait.ts';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SUPPLIER = { id: id(500), name: 'Alpha Labs' };
const SOURCE = { kind: 'payment', id: id(100), number: 'PAY-0007', availablePaise: 50_000 };
const owing = (n: number, paise: number, kind: 'bill' | 'opening_bill' = 'bill') =>
	fakePayable({
		id: id(n),
		kind,
		number: `PB-${n}`,
		invoice_no: `INV-${n}`,
		outstanding_paise: paise,
		review: 'ok',
		due_on: `2026-12-${String(10 + n).padStart(2, '0')}`
	});
const refused = (status: number, body: Record<string, unknown>) =>
	ApiError.fromResponse(new Response(null, { status }), body);

beforeEach(resetWorld);
afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

const openSheet = () => {
	const onOpenChange = vi.fn();
	mountIn(ApplyCreditSheet, {
		side: 'supplier',
		open: true,
		onOpenChange,
		party: SUPPLIER,
		source: SOURCE
	});
	return { onOpenChange };
};
const submit = async (outcome: () => void) => {
	document.querySelector<HTMLFormElement>('#apply-credit-form')!.requestSubmit();
	await until(outcome);
};

describe('apply credit sheet', () => {
	it('says what is being applied, then posts the party, the source and only the lines with an amount', async () => {
		world.data.owingBills = [owing(1, 30_000), owing(2, 20_000, 'opening_bill'), owing(3, 90_000)];
		openSheet();
		expect(document.body.textContent).toContain('Payment PAY-0007 · Alpha Labs · ₹500.00 to apply');
		await until(() => expect(lineRows('payment-allocations')).toHaveLength(3));
		typeInto(fieldByLabel(lineRows('payment-allocations')[0]!, 'Set against this bill'), '300');
		typeInto(fieldByLabel(lineRows('payment-allocations')[1]!, 'Set against this bill'), '100');
		await submit(() => expect(sentTo('applyCredit')).toHaveLength(1));
		expect(sentTo('applyCredit')[0]).toEqual({
			party_id: SUPPLIER.id,
			source_kind: 'payment',
			source_id: SOURCE.id,
			applications: [
				{ target_kind: 'bill', target_id: id(1), amount_paise: 30_000 },
				{ target_kind: 'opening', target_id: id(2), amount_paise: 10_000 }
			]
		});
		expect(world.commandIds.applyCredit).toHaveLength(1);
	});

	it('Settle oldest first spreads the credit over the earliest bills', async () => {
		world.data.owingBills = [owing(2, 40_000), owing(1, 30_000)];
		openSheet();
		await until(() => expect(lineRows('payment-allocations')).toHaveLength(2));
		button(document.body, 'Settle oldest first')!.click();
		await submit(() => expect(sentTo('applyCredit')).toHaveLength(1));
		// ₹500 over the bills as listed: the line of each, in the form's order, "oldest first" decides how much
		expect((sentTo('applyCredit')[0] as { applications: unknown[] }).applications).toEqual([
			{ target_kind: 'bill', target_id: id(2), amount_paise: 20_000 },
			{ target_kind: 'bill', target_id: id(1), amount_paise: 30_000 }
		]);
	});

	it('sends nothing with no amount, or with more than the credit holds, and says so', async () => {
		world.data.owingBills = [owing(1, 90_000)];
		openSheet();
		await until(() => expect(lineRows('payment-allocations')).toHaveLength(1));
		await submit(() =>
			expect(document.body.textContent).toContain('Put an amount against at least one bill.')
		);
		typeInto(fieldByLabel(lineRows('payment-allocations')[0]!, 'Set against this bill'), '600');
		await submit(() =>
			expect(document.body.textContent).toContain(
				'More is put against the bills than the credit left.'
			)
		);
		expect(sentTo('applyCredit')).toEqual([]);
	});

	it('shows Go’s refusal on the line it names and keeps what was typed', async () => {
		world.data.owingBills = [owing(1, 30_000), owing(2, 20_000)];
		world.rejects.applyCredit = refused(409, {
			error: 'exceeds_outstanding',
			errors: { 'applications[0].amount_paise': ['exceeds_outstanding'] }
		});
		openSheet();
		await until(() => expect(lineRows('payment-allocations')).toHaveLength(2));
		// the first bill takes nothing: Go's line 0 is the form's second
		typeInto(fieldByLabel(lineRows('payment-allocations')[1]!, 'Set against this bill'), '150');
		await submit(() => expect(sentTo('applyCredit')).toHaveLength(1));
		await until(() =>
			expect(lineRows('payment-allocations')[1]!.textContent).toContain(
				'more than the bill still owes'
			)
		);
		expect(fieldByLabel(lineRows('payment-allocations')[1]!, 'Set against this bill').value).toBe(
			'150'
		);
		expect(lineRows('payment-allocations')[0]!.textContent).not.toContain(
			'more than the bill still owes'
		);
	});

	it('source_not_credit says there is no credit left, and keeps the sheet open', async () => {
		world.data.owingBills = [owing(1, 30_000)];
		world.rejects.applyCredit = refused(409, { error: 'source_not_credit' });
		const { onOpenChange } = openSheet();
		await until(() => expect(lineRows('payment-allocations')).toHaveLength(1));
		typeInto(fieldByLabel(lineRows('payment-allocations')[0]!, 'Set against this bill'), '100');
		await submit(() =>
			expect(document.body.textContent).toContain('There is no credit left here to use.')
		);
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
	});

	it('says there is nothing to set it against when no bill is owing', async () => {
		world.data.owingBills = [];
		openSheet();
		await until(() =>
			expect(document.body.textContent).toContain('Nothing is owing to set this credit against.')
		);
	});
});

const application = (over: Record<string, unknown>) =>
	fake(PurchaseCreditApplication, {
		source_kind: 'payment',
		source_number: 'PAY-0007',
		target_kind: 'bill',
		target_number: 'PB-1',
		amount_paise: 30_000,
		applied_on: '2026-12-05',
		created_by_support: false,
		created_by_membership_id: id(77),
		reverses_id: undefined,
		reversed_by_id: undefined,
		reason: '',
		...over
	} as never);
const showList = (canUndo: boolean) =>
	mountIn(CreditApplications, {
		side: 'supplier',
		filter: { source_id: SOURCE.id },
		heading: 'Set against',
		canUndo
	});

describe('credit applications', () => {
	it('lists what the credit was set against, as a link to the bill, with the amount and who did it', () => {
		world.data.applications = [application({ id: id(1), target_id: id(11) })];
		showList(true);
		const row = document.querySelector('[data-testid="credit-application"]')!;
		expect(row.textContent).toContain('Bill PB-1');
		expect(row.textContent).toContain('₹300.00');
		expect(row.textContent).toContain('Member 77');
		expect(row.querySelector('a')!.getAttribute('href')).toBe(`/purchase/bills/${id(11)}`);
	});

	it('an undone application is struck through with its reason and offers no Undo', () => {
		world.data.applications = [
			application({
				id: id(2),
				reverses_id: id(1),
				reason: 'wrong bill',
				applied_on: '2026-12-06'
			}),
			application({ id: id(1), reversed_by_id: id(2) })
		];
		showList(true);
		const rows = document.querySelectorAll('[data-testid="credit-application"]');
		expect(rows).toHaveLength(1);
		expect(rows[0]!.querySelector('.line-through')).not.toBeNull();
		expect(rows[0]!.textContent).toContain('wrong bill');
		expect(button(rows[0] as HTMLElement, 'Undo')).toBeUndefined();
	});

	it('a reader without the record permission sees the list and no action', () => {
		world.data.applications = [application({ id: id(1) })];
		showList(false);
		expect(document.querySelectorAll('[data-testid="credit-application"]')).toHaveLength(1);
		expect(button(document.body, 'Undo')).toBeUndefined();
	});

	it('Undo asks for a reason, then undoes it', async () => {
		world.data.applications = [application({ id: id(1) })];
		showList(true);
		button(document.body, 'Undo')!.click();
		const dialog = await openDialog('The bill will owe ₹300.00 again.');
		const reason = dialog.querySelector<HTMLTextAreaElement>('textarea')!;
		reason.value = 'entered on the wrong bill';
		reason.dispatchEvent(new Event('input', { bubbles: true }));
		await until(() => expect(button(dialog, 'Undo')!.disabled).toBe(false));
		button(dialog, 'Undo')!.click();
		await until(() => expect(sentTo('reverseApplication')).toHaveLength(1));
		expect(sentTo('reverseApplication')[0]).toEqual({
			id: id(1),
			reason: 'entered on the wrong bill'
		});
	});

	it('an invoice whose order is still settling says to try again in a moment, not that it cannot be undone', async () => {
		world.data.applications = [application({ id: id(1) })];
		world.rejects.reverseApplication = refused(409, { error: 'order_settling' });
		showList(true);
		button(document.body, 'Undo')!.click();
		const dialog = await openDialog();
		const reason = dialog.querySelector<HTMLTextAreaElement>('textarea')!;
		reason.value = 'again';
		reason.dispatchEvent(new Event('input', { bubbles: true }));
		await until(() => expect(button(dialog, 'Undo')!.disabled).toBe(false));
		button(dialog, 'Undo')!.click();
		await until(() => expect(dialog.textContent).toContain('Try again in a moment.'));
		expect(dialog.textContent).not.toContain('cannot be undone now');
	});

	it('already_reversed closes the dialog and says it was already undone', async () => {
		const info = vi.spyOn(toast, 'info').mockImplementation(() => 'x');
		world.data.applications = [application({ id: id(1) })];
		world.rejects.reverseApplication = refused(409, { error: 'already_reversed' });
		showList(true);
		button(document.body, 'Undo')!.click();
		const dialog = await openDialog();
		const reason = dialog.querySelector<HTMLTextAreaElement>('textarea')!;
		reason.value = 'again';
		reason.dispatchEvent(new Event('input', { bubbles: true }));
		await until(() => expect(button(dialog, 'Undo')!.disabled).toBe(false));
		button(dialog, 'Undo')!.click();
		await until(() => expect(info).toHaveBeenCalledWith('This was already undone.'));
		await until(() => expect(document.querySelector('[role="alertdialog"]')).toBeNull());
	});
});
