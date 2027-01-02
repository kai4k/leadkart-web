/**
 * Taking back an approved stock change (PBI-87c): its movement is reversed, with a reason. A request that is itself a
 * reversal says which line it takes back.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { StockChangeDto } from '#lib/api/generated/contract/schema/StockChangeDto.ts';
import { stockChangeKind } from '#lib/features/stock-changes/view-models.ts';
import { until } from '../../helpers/wait.ts';
import { fake } from '../../../support/fake/vitest.ts';

const h = vi.hoisted(() => ({ data: undefined as unknown, manage: true, sent: [] as unknown[] }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: { canAny: () => h.manage }
}));
const idle = vi.hoisted(() => () => ({
	mutate: () => {},
	mutateAsync: () => Promise.resolve(null),
	reset: () => {},
	isPending: false,
	error: null
}));
vi.mock('#lib/features/stock-changes/queries.ts', () => ({
	stockChangeDetailQuery: () => ({
		data: h.data,
		isPending: false,
		isError: false,
		error: null,
		refetch: () => {}
	}),
	approveStockChangeMutation: idle,
	rejectStockChangeMutation: idle,
	cancelStockChangeMutation: idle
}));
vi.mock('#lib/features/inventory/index.ts', () => ({
	movementLabel: () => 'Stock in',
	reverseMovementMutation: () => ({
		...idle(),
		mutateAsync: (v: unknown) => {
			h.sent.push(v);
			return Promise.resolve(null);
		}
	})
}));

const { default: StockChangeDetail } =
	await import('#lib/features/stock-changes/components/StockChangeDetail.svelte');

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
	h.sent.length = 0;
	h.manage = true;
});

function render(over: Record<string, unknown>) {
	h.data = fake(StockChangeDto, { state: 'approved', type: 'write_off', quantity: 20, ...over });
	component = mount(StockChangeDetail, { target: document.body, props: { id: 'c1' } });
	flushSync();
}
const button = (label: string) =>
	[...document.querySelectorAll('button')].findLast((b) => b.textContent?.trim() === label);

describe('an approved stock change', () => {
	it('names a reversal request and the line it takes back', () => {
		expect(stockChangeKind({ type: 'reversal' })).toBe('Reversal');
		render({
			state: 'pending',
			type: 'reversal',
			reverses_movement: {
				id: '00000000-0000-4000-8000-000000000001',
				type: 'inbound',
				quantity: 7,
				occurred_at: '2026-12-01T10:00:00Z'
			}
		});
		expect(document.body.textContent).toContain('Stock in, 7 packs');
	});

	it('is offered a reversal only while reversible, to who may manage stock', () => {
		render({ reversible: false });
		expect(button('Reverse')).toBeUndefined();
		unmount(component!);
		document.body.innerHTML = '';
		h.manage = false;
		render({ reversible: true, movement_id: '00000000-0000-4000-8000-000000000002' });
		expect(button('Reverse')).toBeUndefined();
	});

	it('reverses its movement with the reason', async () => {
		render({ reversible: true, movement_id: '00000000-0000-4000-8000-000000000002' });
		button('Reverse')!.click();
		await until(() => Boolean(document.querySelector('textarea')));
		const field = document.querySelector<HTMLTextAreaElement>('textarea')!;
		field.value = 'Counted twice';
		field.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		button('Reverse')!.click();
		await until(() => expect(h.sent).toHaveLength(1));
		expect(h.sent[0]).toMatchObject({
			movementId: '00000000-0000-4000-8000-000000000002',
			reason: 'Counted twice',
			commandId: expect.any(String)
		});
	});
});
