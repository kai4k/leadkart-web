import { createContext } from 'svelte';
import { beforeNavigate } from '$app/navigation';

/** One step of the breadcrumb after the app: a label, and where it goes when it is not the current page. */
export interface Crumb {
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
}

export function createShellContext(): ShellContext {
	let hasPrimaryAction = $state(false);
	let crumbs = $state<Crumb[]>([]);
	return {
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
 * AppShell outlives every client navigation, so what one page told it must not reach the next: when
 * the route changes (not a query change on the same page), the context goes back to "said nothing"
 * BEFORE the next page mounts and sets its own. Call during component init.
 */
export function resetShellOnNavigate(shell: ShellContext): void {
	beforeNavigate(({ from, to }) => {
		if (to && from && to.url.pathname !== from.url.pathname) shell.reset();
	});
}

/** Set once by AppShell (per request, never a module singleton); read by the top bar and by pages. */
export const [getShellContext, setShellContext] = createContext<ShellContext>();
