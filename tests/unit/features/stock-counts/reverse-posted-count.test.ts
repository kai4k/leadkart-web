/** Taking back a posted stock count (PBI-87c): `POST /inventory/stock-counts/{countId}/reversals`, with a reason. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { StockCountDto } from '#lib/api/generated/contract/schema/StockCountDto.ts';
import { until } from '../../helpers/wait.ts';
import { fake } from '../../../support/fake/vitest.ts';

const h = vi.hoisted(() => ({ data: undefined as unknown, manage: true, sent: [] as unknown[] }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: { canAny: () => h.manage }
}));
vi.mock('#lib/features/stock-counts/queries.ts', () => {
	const idle = () => ({
		mutate: () => {},
		mutateAsync: () => Promise.resolve(null),
		reset: () => {},
		isPending: false,
		error: null
	});
	return {
		stockCountDetailQuery: () => ({
			data: h.data,
			isPending: false,
			isError: false,
			error: null,
			refetch: () => {}
		}),
		enterStockCountMutation: idle,
		submitStockCountMutation: idle,
		approveStockCountMutation: idle,
		returnStockCountMutation: idle,
		cancelStockCountMutation: idle,
		reverseStockCountMutation: () => ({
			...idle(),
			mutateAsync: (v: unknown) => {
				h.sent.push(v);
				return Promise.resolve(null);
			}
		})
	};
});

const { default: StockCountDetail } =
	await import('#lib/features/stock-counts/components/StockCountDetail.svelte');

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
	h.sent.length = 0;
	h.manage = true;
});

function render(reversible: boolean) {
	h.data = fake(StockCountDto, { state: 'posted', reversible, lines: [] });
	component = mount(StockCountDetail, { target: document.body, props: { id: 'k1' } });
	flushSync();
}
const button = (label: string) =>
	[...document.querySelectorAll('button')].findLast((b) => b.textContent?.trim() === label);

describe('a posted stock count', () => {
	it('is offered a reversal only while reversible, to who may manage stock', () => {
		render(false);
		expect(button('Reverse count')).toBeUndefined();
		unmount(component!);
		document.body.innerHTML = '';
		h.manage = false;
		render(true);
		expect(button('Reverse count')).toBeUndefined();
	});

	it('sends the reason', async () => {
		render(true);
		button('Reverse count')!.click();
		await until(() => Boolean(document.querySelector('textarea')));
		const field = document.querySelector<HTMLTextAreaElement>('textarea')!;
		field.value = 'Counted the wrong shelf';
		field.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		button('Reverse')!.click();
		await until(() => expect(h.sent).toHaveLength(1));
		expect(h.sent[0]).toMatchObject({
			reason: 'Counted the wrong shelf',
			commandId: expect.any(String)
		});
	});
});
