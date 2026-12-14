/**
 * An opening bill's gaps and the one way to fill them (review M-4): both sides' details (a customer's opening
 * receivable, a supplier's opening payable) show the tray, and whoever may fill it adds the bill number once. The fill
 * mutation's observer is detached whenever the dialog opens or closes (`useResetOnChange`).
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import OpeningBillGaps from '#lib/components/feedback/OpeningBillGaps.svelte';

let component: ReturnType<typeof mount> | undefined;
beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

const NUMBERLESS = [{ field: 'bill_number', blocks: [] }] as const;
const addButton = () =>
	[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Add bill number');

type Fill = { send: (n: string) => Promise<unknown>; reset: () => void };
function render(props: {
	gaps: readonly { field: string; blocks: readonly never[] }[];
	fill?: Fill;
}) {
	component = mount(OpeningBillGaps, {
		target: document.body.appendChild(document.createElement('div')),
		props: { kind: 'opening_payable', party: 'Gupta Pharma', ...props }
	});
	flushSync();
}

describe('OpeningBillGaps', () => {
	it('names the gap; whoever may fill it adds the number, sent trimmed, the mutation reset as the dialog opens', async () => {
		const fill = { send: vi.fn().mockResolvedValue(null), reset: vi.fn() };
		render({ gaps: NUMBERLESS, fill });
		expect(document.body.textContent).toContain('bill number');
		const resets = fill.reset.mock.calls.length;
		addButton()?.click();
		flushSync();
		expect(fill.reset.mock.calls.length).toBeGreaterThan(resets);
		const input = document.querySelector<HTMLInputElement>('input[name="bill_number"]');
		if (!input) throw new Error('no bill number field');
		input.value = ' INV-77 ';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		document.querySelector<HTMLFormElement>('#bill-number-form')?.requestSubmit();
		await vi.waitFor(() => expect(fill.send).toHaveBeenCalledWith('INV-77'));
	});

	it('offers no fill to a caller who may not, nor for a bill that has its number', () => {
		render({ gaps: NUMBERLESS });
		expect(addButton()).toBeUndefined();
		if (component) unmount(component);
		document.body.innerHTML = '';
		render({ gaps: [], fill: { send: vi.fn(), reset: vi.fn() } });
		expect(addButton()).toBeUndefined();
	});
});
