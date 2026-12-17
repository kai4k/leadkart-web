import { getContext, setContext, untrack, type Snippet } from 'svelte';
import { MediaQuery } from 'svelte/reactivity';

/** Who holds the shell's bottom slot (the phone tab bar's place): the tabs, or the bulk-action bar. */
type SlotOccupant = 'tabs' | 'bulk';

/**
 * The one place at the bottom of a phone screen. The tab bar lives there; while rows are selected the
 * bulk-action bar takes it over (a phone has room for one bar there, and the blur budget allows one
 * layer), then hands it back. The tab bar reports whether it is on screen (`phone`: CSS decides, the
 * slot only learns it from the tab bar's box, so there is a single phone condition), and the list's bulk
 * bar claims the slot only when it is.
 */
export interface ShellBottomSlot {
	readonly occupant: SlotOccupant;
	/** What the bulk claimant draws in the slot, while it holds it. */
	readonly content: Snippet | null;
	/** The tab bar is on screen: this is the phone shell. */
	readonly phone: boolean;
	setPhone(on: boolean): void;
	/** Take the slot for the bulk bar. Returns the release; calling it twice is harmless. */
	claim(occupant: 'bulk', content?: Snippet): () => void;
}

interface Claim {
	content: Snippet | null;
}

export function createShellBottomSlot(): ShellBottomSlot {
	let phone = $state(false);
	let claims = $state.raw<Claim[]>([]);
	return {
		get occupant() {
			return claims.length > 0 ? 'bulk' : 'tabs';
		},
		get content() {
			return claims.at(-1)?.content ?? null;
		},
		get phone() {
			return phone;
		},
		setPhone(on) {
			phone = on;
		},
		claim(_occupant, content) {
			const mine: Claim = { content: content ?? null };
			// read untracked: a claim made inside an effect must not make that effect depend on the claims
			// it is itself changing (it would release and re-claim forever)
			claims = [...untrack(() => claims), mine];
			return () => {
				claims = untrack(() => claims).filter((c) => c !== mine);
			};
		}
	};
}

const KEY = Symbol('shell-bottom-slot');

/** Set once by AppShell (per request, never a module singleton). */
export function setShellBottomSlot(slot: ShellBottomSlot): void {
	setContext(KEY, slot);
}

/** The slot, or `undefined` on a page outside the shell (a list there keeps its bulk bar in place). */
export function getShellBottomSlot(): ShellBottomSlot | undefined {
	return getContext<ShellBottomSlot | undefined>(KEY);
}

/**
 * The phone variant of `src/app.css` as a media query, for a page outside the shell (sign-in, the legal pages): there
 * is no `desk` container and no tab bar, and the viewport is the width the container would have.
 */
export const PHONE_SHELL_MEDIA = '(width <= 40rem), (pointer: coarse) and (width <= 47.5rem)';

/** Is this the phone shell (a bottom sheet, not a side one). */
export interface PhoneShell {
	readonly current: boolean;
}

/**
 * The phone condition a component reads: inside the shell, the tab bar's own (`slot.phone`: CSS decides, one
 * condition); outside it, `matches` (the phone media query). `usePhoneShell` is the one caller.
 */
export function phoneShellOf(
	slot: ShellBottomSlot | undefined,
	matches: () => boolean
): PhoneShell {
	return {
		get current() {
			return slot ? slot.phone : matches();
		}
	};
}

/** The phone condition for a component, inside the shell or outside it. Call during component init. */
export function usePhoneShell(): PhoneShell {
	const slot = getShellBottomSlot();
	if (slot) return phoneShellOf(slot, () => false);
	const query = new MediaQuery(PHONE_SHELL_MEDIA);
	return phoneShellOf(undefined, () => query.current);
}
