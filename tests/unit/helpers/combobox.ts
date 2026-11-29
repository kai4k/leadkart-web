/**
 * Driving a `Combobox` (form/Combobox.svelte) the way a person does in a component test: open the field, type in its
 * filter box (a server-backed picker hears it through `onInput`), pick an option, or clear the choice.
 */
import { flushSync } from 'svelte';
import { expect, vi } from 'vitest';
import en from '../../../src/lib/i18n/locales/en.json';

/** jsdom has no scrollIntoView; bits Command scrolls the highlighted item into view. */
export function stubScrollIntoView(): void {
	Element.prototype.scrollIntoView ??= vi.fn();
}

/** The field's trigger, by its visible label (the first combobox when no label is given). */
export function comboboxTrigger(label?: string): HTMLButtonElement {
	const triggers = [...document.querySelectorAll<HTMLButtonElement>('button[role="combobox"]')];
	const found = label
		? triggers.find((t) => [...(t.labels ?? [])].some((l) => l.textContent?.trim() === label))
		: triggers[0];
	if (!found) throw new Error(`no combobox labelled ${label ?? '(any)'}`);
	return found;
}

const filterInput = () =>
	document.querySelector<HTMLInputElement>(
		`input[role="combobox"][aria-label="${en.form.combobox.filter}"]`
	);

/** The labels of the options the open list shows (without the chosen one's screen-reader "Selected"). */
export const comboboxOptions = (): string[] =>
	[...document.querySelectorAll('[role="option"]')].map((o) =>
		(o.textContent ?? '').trim().replace(new RegExp(`\\s*${en.form.combobox.selected}$`), '')
	);

/** Opens the field and types `text` in its filter box. */
export async function searchCombobox(trigger: HTMLButtonElement, text: string): Promise<void> {
	stubScrollIntoView();
	trigger.click();
	flushSync();
	await vi.waitFor(() => expect(filterInput()).not.toBeNull());
	const input = filterInput()!;
	input.value = text;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
}

/** Picks the option labelled `label` from the open list (waits for a server-backed list to answer). */
export async function pickComboboxOption(label: string): Promise<void> {
	await vi.waitFor(() => expect(comboboxOptions()).toContain(label));
	const options = [...document.querySelectorAll<HTMLElement>('[role="option"]')];
	options[comboboxOptions().indexOf(label)]!.click();
	flushSync();
}

/** Clears the field's choice with its clear control. */
export function clearCombobox(): void {
	document
		.querySelector<HTMLButtonElement>(`button[aria-label="${en.form.combobox.clear}"]`)!
		.click();
	flushSync();
}
