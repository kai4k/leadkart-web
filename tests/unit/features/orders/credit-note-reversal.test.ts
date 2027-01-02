/**
 * Taking a credit note back: a customer debit note, by a caller with `orders.write_offs.approve`; on an opening bill
 * only by a LeadKart SuperAdmin, who is in the company by impersonation.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const held = vi.hoisted(() => ({
	set: new Set<string>(),
	capabilities: undefined as { impersonation?: unknown } | undefined
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => held.set.has(x)),
		get capabilities() {
			return held.capabilities;
		}
	}
}));
const reverse = vi.hoisted(() => ({
	isPending: false,
	isError: false,
	error: null,
	mutate: () => {},
	mutateAsync: vi.fn(async () => {}),
	reset: () => {}
}));
vi.mock('#lib/features/orders/queries.ts', () => ({ reverseCreditNoteMutation: () => reverse }));

import CreditNoteReversal from '#lib/features/orders/components/CreditNoteReversal.svelte';
import { P } from '#lib/features/auth/index.ts';
import type { CreditNote } from '#lib/features/orders/schemas.ts';
import { fakeCreditNote, fakeCreditNoteRestock } from '../../../support/fake/vitest.ts';
import { until } from '../../helpers/wait.ts';

const note = (over: Partial<CreditNote> = {}) =>
	fakeCreditNote({
		kind: 'credit_note',
		reversed: false,
		reverses_credit_note_id: undefined,
		restock: undefined,
		...over
	});

let host: HTMLElement;
let app: ReturnType<typeof mount> | undefined;
const render = (n: CreditNote, opening = false) => {
	app = mount(CreditNoteReversal, { target: host, props: { note: n, opening } });
	flushSync();
};
const button = () =>
	[...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Reverse');

beforeEach(() => {
	held.set = new Set([P.ordersWriteOffsApprove]);
	held.capabilities = undefined;
	reverse.mutateAsync.mockClear();
	host = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (app) void unmount(app);
	app = undefined;
	document.body.innerHTML = '';
});

describe('reversing a credit note', () => {
	it('sends the reason for a standing credit note', async () => {
		const n = note();
		render(n);
		button()!.click();
		await until(() => expect(document.querySelector('textarea[name="reason"]')).not.toBeNull());
		const box = document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!;
		box.value = 'Raised on the wrong bill';
		box.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		[...document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button')]
			.find((b) => b.textContent?.trim() === 'Reverse credit note')!
			.click();
		await until(() =>
			expect(reverse.mutateAsync).toHaveBeenCalledWith({
				id: n.id,
				req: { reason: 'Raised on the wrong bill' },
				commandId: expect.any(String)
			})
		);
	});

	it.each([
		['a reversed note', { reversed: true }],
		['a debit note', { kind: 'debit_note' as const }],
		['a cancellation note', { kind: 'cancellation_note' as const }]
	])('is not offered on %s', (_, over) => {
		render(note(over));
		expect(button()).toBeUndefined();
	});

	it('is not offered without orders.write_offs.approve', () => {
		held.set.clear();
		render(note());
		expect(button()).toBeUndefined();
	});

	it('on an opening bill, is offered only to an impersonating SuperAdmin', () => {
		render(note(), true);
		expect(button()).toBeUndefined();
		void unmount(app!);
		held.capabilities = { impersonation: {} };
		render(note(), true);
		expect(button()).toBeDefined();
	});

	const restock = (over: Partial<NonNullable<CreditNote['restock']>>) =>
		fakeCreditNoteRestock({
			restocked_at: '2027-01-02T10:00:00Z',
			stalled: false,
			reversal_requested_at: undefined,
			reversal_refusal: undefined,
			...over
		});

	it('says it is waiting for the goods to leave stock', () => {
		render(note({ restock: restock({ reversal_requested_at: '2027-01-02T11:00:00Z' }) }));
		expect(button()).toBeUndefined();
		expect(host.textContent).toContain('Waiting for the returned goods to leave stock');
	});

	it.each([
		['stock_moved', 'have moved since they came back'],
		['batch_not_found', 'batch no longer exists']
	])('says why it was refused (%s) and offers it again', (reversal_refusal, said) => {
		render(note({ restock: restock({ reversal_refusal }) }));
		expect(host.textContent).toContain(said);
		expect(button()).toBeDefined();
	});
});
