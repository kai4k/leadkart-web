import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import TagInputHost from '../stubs/TagInputHost.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

function render(props: Record<string, unknown> = {}) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(TagInputHost, { target, props: { label: 'Tags', ...props } });
	flushSync();
	return target.querySelector<HTMLInputElement>('input')!;
}

const key = (el: HTMLElement, k: string) => {
	el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
	flushSync();
};
const typeText = (el: HTMLInputElement, text: string) => {
	el.value = text;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
};
const tags = () => target.querySelector('[data-testid="tags"]')!.textContent;

describe('TagInput', () => {
	it('is labelled by the visible label, not the placeholder', () => {
		const input = render({ placeholder: 'Add a tag' });
		expect(input.labels?.[0]?.textContent?.trim()).toBe('Tags');
	});

	it('Enter adds a tag and clears the field', () => {
		const input = render();
		typeText(input, 'urgent');
		key(input, 'Enter');
		expect(tags()).toBe('urgent');
		expect(input.value).toBe('');
		expect(target.textContent).toContain('urgent');
	});

	it('comma adds a tag too, and a duplicate is ignored', () => {
		const input = render();
		typeText(input, 'a');
		key(input, ',');
		typeText(input, 'a');
		key(input, 'Enter');
		typeText(input, 'b');
		key(input, 'Enter');
		expect(tags()).toBe('a,b');
	});

	it('Backspace on an empty input removes the last tag', () => {
		const input = render({ initial: ['x', 'y'] });
		key(input, 'Backspace');
		expect(tags()).toBe('x');
	});

	it('Backspace with text typed only edits the text', () => {
		const input = render({ initial: ['x'] });
		typeText(input, 'abc');
		key(input, 'Backspace');
		expect(tags()).toBe('x');
	});

	it('each remove button is named after its tag', () => {
		render({ initial: ['x', 'y'] });
		const remove = target.querySelector<HTMLButtonElement>('button[aria-label="Remove x"]')!;
		remove.click();
		flushSync();
		expect(tags()).toBe('y');
	});

	it('a validator error is announced and described', () => {
		const input = render({ validate: true });
		typeText(input, 'bad tag');
		key(input, 'Enter');
		const alert = target.querySelector('[data-slot="field-error"]')!;
		expect(alert.textContent?.trim()).toBe('No spaces');
		expect(input.getAttribute('aria-invalid')).toBe('true');
		expect(input.getAttribute('aria-describedby')).toContain(alert.id);
		expect(tags()).toBe('');
	});

	describe('the frame owns the trough, the inner input is bare (N-M2)', () => {
		// the frame is the input's parent (the chips and the input share it)
		const frame = (input: HTMLInputElement) => input.parentElement!;
		const tokens = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/);

		it('the inner input draws no trough of its own and nothing carries an important modifier', () => {
			const input = render({ disabled: true, error: 'Bad' });
			expect(tokens(input)).not.toContain('material-trough');
			expect(frame(input)).not.toBe(input);
			const important = [input, frame(input)].flatMap((el) =>
				tokens(el).filter((t) => t.endsWith('!'))
			);
			expect(important).toEqual([]);
		});

		it('disabled re-points the frame material instead of overriding its fill', () => {
			const input = render({ disabled: true });
			expect(tokens(frame(input))).toContain('[--trough:var(--muted)]');
			expect(tokens(frame(input)).filter((t) => t.startsWith('bg-'))).toEqual([]);
		});

		it('the invalid border comes from the frame recipe alone: no second data-invalid rule', () => {
			const input = render({ error: 'Bad' });
			expect(frame(input).hasAttribute('data-invalid')).toBe(false);
			expect(tokens(frame(input))).not.toContain('data-invalid:border-destructive');
			expect(input.getAttribute('aria-invalid')).toBe('true');
		});
	});

	it('error and hint both describe the input', () => {
		const input = render({ error: 'Too few', hint: 'Add some' });
		expect(input.getAttribute('aria-invalid')).toBe('true');
		expect(input.getAttribute('aria-describedby')!.split(' ')).toHaveLength(2);
	});
});

describe('TagInput suggestions and focus', () => {
	const list = () => target.querySelector('[role="listbox"]');
	const open = () => {
		const input = render({ suggestions: ['urgent'] });
		input.focus();
		typeText(input, 'urg');
		expect(list()).not.toBeNull();
		return input;
	};

	it('stays open for a field that is focused again at once', () => {
		vi.useFakeTimers();
		// refused text stays in the field over a blur, so its suggestions are there to show again
		const input = render({ suggestions: ['two words more'], validate: true });
		input.focus();
		typeText(input, 'two words');
		input.blur();
		input.focus();
		vi.runAllTimers();
		flushSync();
		expect(list()).not.toBeNull();
		vi.useRealTimers();
	});

	it('a press anywhere on the list (its scrollbar too) keeps focus in the field', () => {
		open();
		const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
		list()!.dispatchEvent(press);
		expect(press.defaultPrevented).toBe(true);
	});
});
