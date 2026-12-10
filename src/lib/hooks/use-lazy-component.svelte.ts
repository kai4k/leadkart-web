/**
 * A component loaded on first need instead of with the page: an overlay the shell mounts on every page but a person
 * opens now and then (the command palette, the inbox, the shortcut sheet) or one that has nothing to show until the
 * app has started (the toaster). Its module and what only it imports leave every page's first load
 * (`npm run size:critical`); the first open waits for one small request.
 *
 * `load()` starts the import once; `current` is the component when it has arrived (render it under `{#if}`). A load
 * that fails (offline, a deploy replaced the chunk) is forgotten, so the next `load()` tries again.
 */
export interface LazyComponent<C> {
	readonly current: C | undefined;
	load(): void;
}

export function createLazyComponent<C>(loader: () => Promise<{ default: C }>): LazyComponent<C> {
	let current = $state.raw<C | undefined>(undefined);
	let started = false;
	return {
		get current() {
			return current;
		},
		load() {
			if (started) return;
			started = true;
			loader().then(
				(module) => {
					current = module.default;
				},
				() => {
					started = false;
				}
			);
		}
	};
}
