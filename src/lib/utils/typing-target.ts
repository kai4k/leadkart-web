/**
 * The one test for "the person is typing" (and "the keys belong to an open overlay") that every keyboard shortcut
 * shares: the dock's chords, a list's keys, a record's keys. A shortcut never fires inside a text field, except
 * Ctrl/Cmd+Enter and Escape, which the form surfaces own.
 */

/** The `<html>` attribute of the "Single-key shortcuts" look setting (`features/preferences`, written at SSR). */
export const SINGLE_KEYS_ATTRIBUTE = 'data-shortcuts';

/**
 * The person has single-key shortcuts on (the default). Off, the keys that act beyond the focused control (`/`, `n`,
 * `?`, a record's keys, the `g` chords) do nothing (WCAG 2.1.4); a focused list's own keys stay.
 */
export function singleKeysOn(): boolean {
	return (
		typeof document === 'undefined' ||
		document.documentElement.getAttribute(SINGLE_KEYS_ATTRIBUTE) !== 'off'
	);
}

/** True when keys go into text: a field, a select or editable content. Shortcuts stay out of its way. */
export function isTypingTarget(el: EventTarget | null): boolean {
	if (!(el instanceof HTMLElement)) return false;
	return (
		el instanceof HTMLInputElement ||
		el instanceof HTMLTextAreaElement ||
		el instanceof HTMLSelectElement ||
		el.isContentEditable ||
		el.getAttribute('contenteditable') === 'true' ||
		el.getAttribute('contenteditable') === ''
	);
}

/** True inside an open modal, menu or list box, whose keys are its own (a `g h` there must not navigate behind it). */
export function inOverlay(el: EventTarget | null): boolean {
	return (
		el instanceof Element &&
		el.closest(
			'[aria-modal="true"], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'
		) !== null
	);
}

/** A single-key shortcut may act on this key press: no modifier, not typing, not in an overlay, not taken. */
export function isPlainShortcut(e: KeyboardEvent): boolean {
	return !(
		e.defaultPrevented ||
		e.ctrlKey ||
		e.metaKey ||
		e.altKey ||
		isTypingTarget(e.target) ||
		inOverlay(e.target)
	);
}
