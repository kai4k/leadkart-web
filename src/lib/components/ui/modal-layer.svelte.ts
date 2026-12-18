/**
 * The modal layer's order (ui/CUSTOMIZATIONS.md). Every scrim and panel sits on `--z-modal`, so document order
 * decides which modal covers which, and that order must be the order they OPENED in. bits-ui's Portal mounts its
 * place at the end of `<body>` when the component mounts, not when it opens: a page-level dialog mounted with the
 * page (the reason to enter a company) then sat under a sheet opened later, and the sheet took its clicks.
 *
 * A Root wrapper (`dialog.svelte`, `sheet.svelte`, `alert-dialog.svelte`) counts its openings; its Portal wrapper
 * is keyed on that count, so each opening mounts a fresh place at the end of `<body>`. A close keeps the place
 * (the exit animation plays out where it is).
 */
import { getContext, setContext } from 'svelte';

const KEY = Symbol('modal-layer');

export interface ModalLayer {
	/** How many times the modal has opened: the Portal remounts (at the end of `<body>`) when it changes. */
	readonly generation: number;
}

/** In a Root wrapper, while it initialises: counts each opening for its Portal. */
export function provideModalLayer(open: () => boolean): void {
	// A derived, not an effect: the count is read by the Portal in the same pass that mounts the content. An effect
	// moved the key AFTER the content had mounted once, so bits-ui's content was torn down before its own effects
	// had run; its body lock (`ScrollLock`) was already registered and its teardown never was, so the lock leaked and
	// the body kept `pointer-events: none` after the modal closed (an alert dialog opened over a form dialog).
	let count = 0;
	let wasOpen = false;
	const generation = $derived.by(() => {
		const now = open();
		if (now && !wasOpen) count += 1;
		wasOpen = now;
		return count;
	});
	setContext<ModalLayer>(KEY, {
		get generation() {
			return generation;
		}
	});
}

/** In a Portal wrapper, while it initialises: the layer of the modal it belongs to (none outside a wrapped Root). */
export function modalLayer(): ModalLayer | undefined {
	return getContext<ModalLayer | undefined>(KEY);
}
