/**
 * Focus return for modal surfaces (Dialog, AlertDialog, Sheet, Popover content).
 *
 * bits-ui puts focus back on whatever was focused when the surface opened. Safari, and WebKit on every
 * platform, do not focus a `<button>` on a mouse click, so nothing was focused: on close focus stayed
 * on `<body>`, and a keyboard user lost their place. The control a person just clicked is the trigger
 * that APG wants focus back on, so this remembers the last clicked control (a keyboard Enter/Space on
 * a button is a click too) and returns focus to it on close when focus is not already on it (a control
 * clicked inside a surface that is already open is the invoker of a nested one; a focused button, a
 * keyboard open, is left to bits-ui). A caller's own
 * `onOpenAutoFocus` / `onCloseAutoFocus` runs first and `preventDefault()` on it keeps the default out.
 */

// `[tabindex="-1"]` is a programmatic focus target (`main#main-content`), never a control that opens something
const INVOKER =
	'button, a[href], summary, [role="button"], [role="menuitem"], [tabindex]:not([tabindex="-1"])';

// what the person did last: a key pressed after a click means a later surface was not opened by that click
// (a shortcut), while Enter or Space on a button is followed by its own click
let lastClicked: HTMLElement | null = null;

if (typeof document !== 'undefined') {
	document.addEventListener(
		'click',
		(event) => {
			const target = event.target;
			lastClicked = target instanceof Element ? target.closest<HTMLElement>(INVOKER) : null;
		},
		true
	);
	document.addEventListener('keydown', () => (lastClicked = null), true);
}

type FocusHook = (event: Event) => void;

export type FocusReturn = {
	/** Pass as `onOpenAutoFocus`; remembers the invoker when nothing is focused. */
	open: (callerHandler?: FocusHook) => FocusHook;
	/** Pass as `onCloseAutoFocus`; returns focus to the remembered invoker. */
	close: (callerHandler?: FocusHook) => FocusHook;
};

export function createFocusReturn(): FocusReturn {
	let invoker: HTMLElement | null = null;
	return {
		open: (callerHandler) => (event) => {
			// the control that was just clicked, when focus is NOT on it (a button never takes focus on a mouse
			// click in WebKit, so focus is on the body, or, in a nested overlay, on a field of the surface below).
			// A just-mounted surface cannot hold the earlier click, and bits-ui passes an undispatched event
			// (no target), so the event is never consulted.
			invoker = lastClicked !== document.activeElement ? lastClicked : null;
			callerHandler?.(event);
		},
		close: (callerHandler) => (event) => {
			callerHandler?.(event);
			const target = invoker;
			invoker = null;
			if (event.defaultPrevented || !target?.isConnected) return;
			event.preventDefault();
			target.focus({ preventScroll: true });
		}
	};
}

/**
 * An `onCloseAutoFocus` for a surface whose opener is gone (a sheet that closed before its result opened, an action
 * the result removed): focus goes to the first of `targets` still in the page, so it never falls to `<body>`
 * (WCAG 2.4.3). None there: the default runs.
 */
export function focusOnClose(
	targets: () => ReadonlyArray<HTMLElement | null | undefined>
): FocusHook {
	return (event) => {
		const target = targets().find((el) => el?.isConnected);
		if (!target) return;
		event.preventDefault();
		target.focus({ preventScroll: true });
	};
}
