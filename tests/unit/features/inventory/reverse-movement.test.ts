/**
 * Reversing a ledger line made in error (PBI-87c): `POST /inventory/movements/{movementId}/reversals`, with a reason.
 * Offered only on a line Go calls reversible, to `inventory.stock.manage`.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { movementSchema } from '#lib/features/inventory/schemas.ts';
import { movementLine } from '#lib/features/inventory/view-models.ts';
import { fakeInfiniteList } from '../../../support/infinite-list-fake.ts';
import { until } from '../../helpers/wait.ts';
import { movement, U } from './inventory-record-factories';

const h = vi.hoisted(() => ({ manage: true, sent: [] as unknown[] }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: { canAny: () => h.manage }
}));
vi.mock('#lib/features/users/index.ts', () => ({
	attributionName: () => 'Asha',
	memberNamesQuery: () => ({ data: undefined })
}));
vi.mock('#lib/features/inventory/queries.ts', () => ({
	reverseMovementMutation: () => ({
		isPending: false,
		isError: false,
		error: null,
		mutateAsync: (v: unknown) => {
			h.sent.push(v);
			return Promise.resolve(null);
		},
		reset: () => {}
	})
}));
vi.mock('#lib/components/data/RowActionsMenu.svelte', async () => ({
	default: (await import('../../stubs/CaptureRowActions.svelte')).default
}));

const { default: LedgerTable } =
	await import('#lib/features/inventory/components/LedgerTable.svelte');

let component: ReturnType<typeof mount> | undefined;
beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
	h.sent.length = 0;
	h.manage = true;
});

const line = (over: Record<string, unknown>) => movementSchema.parse(movement(over));

function render(items: ReturnType<typeof line>[]) {
	const list = fakeInfiniteList<ReturnType<typeof line>>({ items, state: 'ready' });
	component = mount(LedgerTable, {
		target: document.body.appendChild(document.createElement('div')),
		props: { list, caption: 'Ledger' }
	});
	flushSync();
}
const reverse = () => [...document.querySelectorAll<HTMLButtonElement>('[data-action="reverse"]')];

describe('reversing a ledger line', () => {
	it('names a reversal, with which way it moved the stock', () => {
		expect(movementLine(line({ type: 'reversal', quantity: -5 }), () => '')).toMatchObject({
			label: 'Reversed',
			change: '−5'
		});
		expect(movementLine(line({ type: 'reversal', quantity: 5 }), () => '').change).toBe('+5');
	});

	it('is offered only on a reversible line, to who may manage stock', () => {
		render([line({ reversible: true }), line({ id: U(71), reversible: false })]);
		expect(reverse()).toHaveLength(1);
		unmount(component!);
		document.body.innerHTML = '';
		h.manage = false;
		render([line({ reversible: true })]);
		expect(reverse()).toHaveLength(0);
	});

	it('sends the reason for that line', async () => {
		const m = line({ reversible: true });
		render([m]);
		reverse()[0]!.click();
		flushSync();
		const field = document.querySelector<HTMLTextAreaElement>('textarea')!;
		field.value = 'Wrong batch';
		field.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		[...document.querySelectorAll('button')]
			.findLast((b) => b.textContent?.trim() === 'Reverse')!
			.click();
		await until(() => expect(h.sent).toHaveLength(1));
		expect(h.sent[0]).toMatchObject({ movementId: m.id, reason: 'Wrong batch' });
		expect((h.sent[0] as { commandId: string }).commandId).toBeTruthy();
	});
});
