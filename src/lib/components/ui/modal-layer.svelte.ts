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
import { getContext, setContext, untrack } from 'svelte';

const KEY = Symbol('modal-layer');

export interface ModalLayer {
	/** How many times the modal has opened: the Portal remounts (at the end of `<body>`) when it changes. */
	readonly generation: number;
	/**
	 * False in the one pass where the modal has been told to open but its opening is not counted yet. The Portal renders
	 * nothing then, so its content mounts once, under the key of this opening. Mounted under the old key and then
	 * re-keyed, bits-ui's content was torn down before its own effects had run: its `ScrollLock` had registered the body
	 * lock but never its teardown, the lock leaked and the body kept `pointer-events: none` after the modal closed.
	 */
	readonly ready: boolean;
}

/** In a Root wrapper, while it initialises: counts each opening for its Portal. */
export function provideModalLayer(open: () => boolean): void {
	let generation = $state(0);
	let counted = $state(false);
	$effect.pre(() => {
		if (open()) {
			if (!untrack(() => counted)) {
				untrack(() => (generation += 1));
				counted = true;
			}
		} else if (untrack(() => counted)) {
			counted = false;
		}
	});
	setContext<ModalLayer>(KEY, {
		get generation() {
			return generation;
		},
		get ready() {
			return !open() || counted;
		}
	});
}

/** In a Portal wrapper, while it initialises: the layer of the modal it belongs to (none outside a wrapped Root). */
export function modalLayer(): ModalLayer | undefined {
	return getContext<ModalLayer | undefined>(KEY);
}
