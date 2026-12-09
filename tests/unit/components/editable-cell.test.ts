import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import EditableCell from '#lib/components/data/EditableCell.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

/** An editor the way a caller writes one: a field that calls `set` as the person types. */
const editor = createRawSnippet<[{ value: string; set: (v: string) => void }]>((ctx) => ({
	render: () => `<input aria-label="Email" value="${ctx().value}" />`,
	setup(el) {
		const input = el as HTMLInputElement;
		input.addEventListener('input', () => ctx().set(input.value));
	}
}));

function render(props: Record<string, unknown> = {}) {
	const onSave = vi.fn();
	target = document.body.appendChild(document.createElement('div'));
	component = mount(EditableCell as never, {
		target,
		props: { label: 'Edit email, row 17', value: 'asha@example.test', onSave, editor, ...props }
	});
	flushSync();
	return { onSave };
}
const cell = () => target.querySelector<HTMLButtonElement>('button')!;
const field = () =>
	document.body.querySelector<HTMLInputElement>('[data-slot="popover-content"] input');
const key = (el: Element, k: string) => {
	el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
	flushSync();
};
const type = (el: HTMLInputElement, text: string) => {
	el.value = text;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
};
const open = async () => {
	cell().focus();
	cell().click();
	flushSync();
	await new Promise((r) => setTimeout(r, 0));
	flushSync();
};

describe('EditableCell', () => {
	it('opens, saves on Enter, cancels on Escape and returns focus', async () => {
		const { onSave } = render();
		expect(cell().textContent?.trim()).toBe('asha@example.test');
		expect(field()).toBeNull();

		await open();
		expect(field()).not.toBeNull();
		type(field()!, 'new@example.test');
		key(field()!, 'Enter');
		expect(onSave).toHaveBeenCalledExactlyOnceWith('new@example.test');
		await new Promise((r) => setTimeout(r, 50));
		expect(field()).toBeNull();
		expect(document.activeElement).toBe(cell());

		await open();
		type(field()!, 'discarded@example.test');
		key(field()!, 'Escape');
		await new Promise((r) => setTimeout(r, 50));
		expect(onSave).toHaveBeenCalledTimes(1);
		expect(field()).toBeNull();
		expect(document.activeElement).toBe(cell());

		// a cancelled edit never leaks into the next one
		await open();
		expect(field()!.value).toBe('asha@example.test');
	});

	it('saves with the Save button and closes with Cancel', async () => {
		const { onSave } = render();
		await open();
		type(field()!, 'b@example.test');
		const buttons = [
			...document.body.querySelectorAll<HTMLButtonElement>('[data-slot="popover-content"] button')
		];
		buttons.find((b) => b.textContent?.trim() === 'Save')!.click();
		flushSync();
		expect(onSave).toHaveBeenCalledExactlyOnceWith('b@example.test');
	});

	it('closes without saving when nothing changed', async () => {
		const { onSave } = render();
		await open();
		key(field()!, 'Enter');
		await new Promise((r) => setTimeout(r, 50));
		expect(onSave).not.toHaveBeenCalled();
		expect(field()).toBeNull();
	});

	it('names the cell for assistive tech', () => {
		render();
		expect(cell().getAttribute('aria-label')).toBe('Edit email, row 17');
		expect(cell().getAttribute('aria-haspopup')).toBe('dialog');
	});

	it('shows the error state', () => {
		render({ error: 'Not an email address.' });
		expect(cell().getAttribute('aria-invalid')).toBe('true');
		expect(cell().className).toContain('text-destructive');
		const described = cell().getAttribute('aria-describedby');
		expect(document.getElementById(described!)?.textContent).toBe('Not an email address.');
	});

	it('is a plain value when disabled and shows a dash when empty', () => {
		render({ disabled: true, value: '' });
		expect(cell().disabled).toBe(true);
		expect(cell().textContent?.trim()).toBe('—');
		expect(cell().getAttribute('aria-invalid')).toBeNull();
	});
});
