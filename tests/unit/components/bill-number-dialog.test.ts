/**
 * Adding the number of a bill from the old books that an import landed without one (lane OA, BFF 5ab): fill-only, on
 * either side (a customer's opening receivable, a supplier's opening payable). The number travels trimmed; Go's
 * refusals are said on the field from their code, never Go's text.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import en from '#lib/i18n/locales/en.json';
import { ApiError } from '#lib/api/api-errors.ts';
import BillNumberDialog from '#lib/components/form/BillNumberDialog.svelte';

let component: ReturnType<typeof mount> | undefined;
beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

function render(onSubmit: (n: string) => Promise<unknown>) {
	component = mount(BillNumberDialog, {
		target: document.body.appendChild(document.createElement('div')),
		props: { open: true, onOpenChange: () => {}, party: 'Gupta Pharma', onSubmit }
	});
	flushSync();
	const input = document.querySelector<HTMLInputElement>('input[name="bill_number"]');
	if (!input) throw new Error('no bill number field');
	return input;
}
const type = (el: HTMLInputElement, value: string) => {
	el.value = value;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
};
const submit = () => {
	document.querySelector<HTMLFormElement>('#bill-number-form')?.requestSubmit();
	flushSync();
};

describe('BillNumberDialog', () => {
	it("names the party's bill, and sends the number trimmed", async () => {
		const onSubmit = vi.fn().mockResolvedValue(null);
		const input = render(onSubmit);
		expect(document.body.textContent).toContain('Gupta Pharma');
		type(input, '  INV-77 ');
		submit();
		await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledWith('INV-77'));
	});

	it('a blank number is refused before Go', async () => {
		const onSubmit = vi.fn();
		const input = render(onSubmit);
		type(input, '   ');
		submit();
		await vi.waitFor(() => expect(input.getAttribute('aria-invalid')).toBe('true'));
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it.each([
		[409, 'bill_number_taken', en.form.errors.billNumberTaken],
		[422, 'field_already_set', en.form.errors.fieldAlreadySet]
	])('%i %s is said on the field, never Go’s text', async (status, code, line) => {
		const onSubmit = vi.fn().mockRejectedValue(
			ApiError.fromResponse(new Response(null, { status }), {
				error: code,
				message: 'GO TEXT',
				errors: { bill_number: [code] }
			})
		);
		const input = render(onSubmit);
		type(input, 'INV-77');
		submit();
		await vi.waitFor(() => {
			flushSync();
			expect(document.body.textContent).toContain(line);
		});
		expect(document.body.textContent).not.toContain('GO TEXT');
	});
});
