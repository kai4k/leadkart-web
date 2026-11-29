import { createContext } from 'svelte';
import { onNavigate } from '$app/navigation';

/** One step of the breadcrumb after the app: a label, and where it goes when it is not the current page. */
interface Crumb {
	label: string;
	href?: string;
}

/**
 * What a page tells the shell about itself: whether it carries its own filled main action (the top bar's
 * New then steps back to tonal) and the crumbs that follow `Home › {app}`.
 */
export interface ShellContext {
	readonly hasPrimaryAction: boolean;
	setPrimaryAction(on: boolean): void;
	readonly crumbs: Crumb[];
	setCrumbs(crumbs: Crumb[]): void;
	/** Back to a page that said nothing: no crumbs, no filled action of its own. */
	reset(): void;
	/**
	 * The Look and feel dialog, opened from the user menu and from the phone's More sheet and mounted once
	 * by AppShell. It belongs to the shell, not to a page, so `reset()` leaves it alone.
	 */
	readonly lookAndFeelOpen: boolean;
	/** Where focus goes when it closes: the control that asked (the menu item that did is gone by then). */
	readonly lookAndFeelReturn: HTMLElement | null;
	setLookAndFeelOpen(open: boolean, returnTo?: HTMLElement | null): void;
	/**
	 * The inbox overlay, anchored to the bell: opened by the bell and by the phone's More sheet. Like the
	 * dialog above it belongs to the shell, so `reset()` leaves it alone.
	 */
	readonly inboxOpen: boolean;
	setInboxOpen(open: boolean): void;
	/** The unread count the bell read, shared so the phone's More entry shows it without a second query. */
	readonly unreadCount: number;
	setUnreadCount(count: number): void;
}

export function createShellContext(): ShellContext {
	let hasPrimaryAction = $state(false);
	let crumbs = $state<Crumb[]>([]);
	let lookAndFeelOpen = $state(false);
	let lookAndFeelReturn = $state.raw<HTMLElement | null>(null);
	let inboxOpen = $state(false);
	let unreadCount = $state(0);
	return {
		get inboxOpen() {
			return inboxOpen;
		},
		setInboxOpen(open) {
			inboxOpen = open;
		},
		get unreadCount() {
			return unreadCount;
		},
		setUnreadCount(count) {
			unreadCount = count;
		},
		get lookAndFeelOpen() {
			return lookAndFeelOpen;
		},
		get lookAndFeelReturn() {
			return lookAndFeelReturn;
		},
		setLookAndFeelOpen(open, returnTo) {
			lookAndFeelOpen = open;
			// closing keeps the target: the dialog reads it as it hands focus back
			if (open) lookAndFeelReturn = returnTo ?? null;
		},
		get hasPrimaryAction() {
			return hasPrimaryAction;
		},
		setPrimaryAction(on) {
			hasPrimaryAction = on;
		},
		get crumbs() {
			return crumbs;
		},
		setCrumbs(next) {
			crumbs = next;
		},
		reset() {
			hasPrimaryAction = false;
			crumbs = [];
		}
	};
}

/**
 * AppShell outlives every client navigation, so what one page told it must not reach the next. The
 * context goes back to "said nothing" when the ROUTE changes, in `onNavigate`: it runs only after every
 * `beforeNavigate` passed (a leave guard that declines keeps the page, and its crumbs, on screen) and
 * before the new page renders and sets its own. A same-route navigation (`/x/a` -> `/x/b`, a query
 * change) reuses the page component, which owns its own updates, so nothing is wiped. Call during init.
 */
export function resetShellOnNavigate(shell: ShellContext): void {
	onNavigate(({ from, to }) => {
		if (from && to && from.route.id !== to.route.id) shell.reset();
	});
}

/** Set once by AppShell (per request, never a module singleton); read by the top bar and by pages. */
export const [getShellContext, setShellContext] = createContext<ShellContext>();
