/**
 * The dock's keyboard rules, pure: the `g` then letter chord for each app, the arithmetic of roving focus
 * along the dock, and the one test for "the person is typing" that every global shortcut shares.
 */
import type { AppKey } from '#lib/config/nav.ts';

/** `g` then this key opens the app (only when the viewer has it in the dock). Letters follow the app's name. */
const CHORDS: Readonly<Record<string, AppKey>> = {
	h: 'home',
	l: 'leads',
	o: 'orders',
	y: 'payments',
	s: 'stock',
	u: 'purchase',
	t: 'team',
	',': 'settings',
	c: 'companies',
	p: 'people'
};

/** The app a chord's second key opens, or null. Letters are not case-sensitive. */
export function dockChord(key: string): AppKey | null {
	return CHORDS[key.toLowerCase()] ?? null;
}

/** The key of an app's chord, for the shortcut sheet (`T` for Team, `,` for Settings). */
export function chordKeyOf(app: AppKey): string | null {
	return Object.entries(CHORDS).find(([, a]) => a === app)?.[0] ?? null;
}

type RovingKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Home' | 'End';
export type DockOrientation = 'horizontal' | 'vertical';

/**
 * The index focus moves to. Along the dock's own axis the arrows step and wrap; the other axis is left
 * alone; Home and End jump to the ends.
 */
export function nextIndex(
	current: number,
	key: RovingKey,
	length: number,
	orientation: DockOrientation
): number {
	if (length <= 0) return current;
	if (key === 'Home') return 0;
	if (key === 'End') return length - 1;
	const forward = orientation === 'horizontal' ? 'ArrowRight' : 'ArrowDown';
	const back = orientation === 'horizontal' ? 'ArrowLeft' : 'ArrowUp';
	if (key === forward) return (current + 1) % length;
	if (key === back) return (current - 1 + length) % length;
	return current;
}

export const ROVING_KEYS: readonly string[] = [
	'ArrowLeft',
	'ArrowRight',
	'ArrowUp',
	'ArrowDown',
	'Home',
	'End'
];

/** True inside an open modal, menu or list box, whose keys are its own (a `g h` there must not navigate behind it). */
export function inOverlay(el: EventTarget | null): boolean {
	return (
		el instanceof Element &&
		el.closest(
			'[aria-modal="true"], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'
		) !== null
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
