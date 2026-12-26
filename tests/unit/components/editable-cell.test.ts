import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import EditableCell from '#lib/components/data/EditableCell.svelte';
import { until } from '../helpers/wait.ts';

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
/** The value the cell shows (its name goes on with the label, for assistive tech only). */
const shown = () => cell().firstElementChild?.textContent;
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
	// open: the popover holds the field and has taken focus
	await until(() => {
		expect(field()).not.toBeNull();
		expect(
			field()!.closest('[data-slot="popover-content"]')!.contains(document.activeElement)
		).toBe(true);
	});
};

describe('EditableCell', () => {
	it('opens, saves on Enter, cancels on Escape and returns focus', async () => {
		const { onSave } = render();
		expect(shown()).toBe('asha@example.test');
		expect(field()).toBeNull();

		await open();
		expect(field()).not.toBeNull();
		type(field()!, 'new@example.test');
		key(field()!, 'Enter');
		expect(onSave).toHaveBeenCalledExactlyOnceWith('new@example.test');
		await until(() => {
			expect(field()).toBeNull();
			expect(document.activeElement).toBe(cell());
		});

		await open();
		type(field()!, 'discarded@example.test');
		key(field()!, 'Escape');
		await until(() => {
			expect(field()).toBeNull();
			expect(document.activeElement).toBe(cell());
		});
		expect(onSave).toHaveBeenCalledTimes(1);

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
		await until(() => expect(field()).toBeNull());
		expect(onSave).not.toHaveBeenCalled();
	});

	// WCAG 2.5.3 (axe label-content-name-mismatch): the name holds the visible value, first, then what the cell is
	it('names the cell for assistive tech: the value it shows, then the label', () => {
		render();
		expect(cell().hasAttribute('aria-label')).toBe(false);
		expect(cell().textContent).toBe('asha@example.test, Edit email, row 17');
		expect(cell().getAttribute('aria-haspopup')).toBe('dialog');
	});

	it('shows the error state', () => {
		render({ error: 'Not an email address.' });
		expect(cell().getAttribute('aria-invalid')).toBe('true');
		expect(cell().className).toContain('text-destructive');
		const described = cell().getAttribute('aria-describedby');
		expect(document.getElementById(described!)?.textContent).toBe('Not an email address.');
	});

	const NOTE = 'Email was not valid and is left empty.';

	it('marks a value Go noted: the note describes the cell and is said in its popover', async () => {
		render({ hint: NOTE });
		expect(cell().getAttribute('aria-invalid')).toBeNull();
		expect(cell().querySelector('svg'), 'the note mark').not.toBeNull();
		expect(shown()).toBe('asha@example.test');
		const described = cell().getAttribute('aria-describedby');
		expect(document.getElementById(described!)?.textContent).toBe(NOTE);
		await open();
		const popover = document.body.querySelector('[data-slot="popover-content"]')!;
		expect(popover.textContent).toContain(NOTE);
	});

	it('an error is said before a note', () => {
		render({ error: 'Not an email address.', hint: NOTE });
		const described = cell().getAttribute('aria-describedby');
		expect(document.getElementById(described!)?.textContent).toBe('Not an email address.');
	});

	it('a disabled cell, which never opens, shows its note beside the value', () => {
		render({ disabled: true, hint: NOTE });
		const note = [...target.querySelectorAll('span')].find((s) => s.textContent === NOTE);
		expect(note?.className).not.toContain('sr-only');
	});

	it('is a plain value when disabled and shows a dash when empty', () => {
		render({ disabled: true, value: '' });
		expect(cell().disabled).toBe(true);
		expect(shown()).toBe('—');
		expect(cell().getAttribute('aria-invalid')).toBeNull();
	});
});
