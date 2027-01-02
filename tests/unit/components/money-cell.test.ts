/**
 * MoneyCell: a whole-rupee field over integer paise. The cell shows rupees, reports paise (or null when emptied),
 * is named by its row for a screen reader, and never rewrites text that is not an amount.
 */
import { type ComponentProps, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MoneyCell from '#lib/components/data/MoneyCell.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

function render(props: ComponentProps<typeof MoneyCell>) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(MoneyCell, { target, props });
	flushSync();
	return target.querySelector<HTMLInputElement>('input')!;
}
const blurWith = (el: HTMLInputElement, text: string) => {
	el.focus();
	el.value = text;
	el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
	flushSync();
	el.blur();
	flushSync();
};

describe('MoneyCell', () => {
	it('shows paise as whole rupees, named by its row', () => {
		const input = render({ value: 1_250_000, onChange: vi.fn(), label: 'Asha Rao' });
		expect(input.value).toBe('12500');
		expect(target.querySelector('[data-slot="money-cell"]')).not.toBeNull();
		expect(target.textContent).toContain('₹');
		expect(
			input.getAttribute('aria-label') ?? target.querySelector('label')?.textContent
		).toContain('Asha Rao');
	});

	it('an unset value is an empty field with the placeholder', () => {
		const input = render({
			value: null,
			onChange: vi.fn(),
			label: 'Asha Rao',
			placeholder: 'None set'
		});
		expect(input.value).toBe('');
		expect(input.placeholder).toBe('None set');
	});

	it('typing rupees reports integer paise', () => {
		const onChange = vi.fn();
		const input = render({ value: null, onChange, label: 'Asha Rao' });
		blurWith(input, '7500');
		expect(onChange).toHaveBeenLastCalledWith(750_000);
	});

	it('an Indian-grouped amount is read as the number', () => {
		const onChange = vi.fn();
		const input = render({ value: null, onChange, label: 'Asha Rao' });
		blurWith(input, '1,00,000');
		expect(onChange).toHaveBeenLastCalledWith(10_000_000);
	});

	it('emptying the field reports null (none set), not zero', () => {
		const onChange = vi.fn();
		const input = render({ value: 500_000, onChange, label: 'Asha Rao' });
		blurWith(input, '');
		expect(onChange).toHaveBeenLastCalledWith(null);
	});

	it('text that is not an amount stays as typed, says so and reports nothing', () => {
		const onChange = vi.fn();
		const input = render({ value: 500_000, onChange, label: 'Asha Rao' });
		blurWith(input, 'abc');
		expect(input.value).toBe('abc');
		expect(input.getAttribute('aria-invalid')).toBe('true');
		expect(onChange).not.toHaveBeenCalled();
	});

	it('a value under the minimum is refused, not clamped', () => {
		const onChange = vi.fn();
		const input = render({ value: null, onChange, label: 'Asha Rao', min: 10 });
		blurWith(input, '5');
		expect(input.value).toBe('5');
		expect(onChange).not.toHaveBeenCalled();
	});

	it('disabled disables the field', () => {
		const input = render({ value: 100, onChange: vi.fn(), label: 'Asha Rao', disabled: true });
		expect(input.disabled).toBe(true);
	});
});
