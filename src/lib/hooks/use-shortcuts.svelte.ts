/**
 * The page's live keyboard shortcuts (W3 lists spec §5): a component that handles a key registers its entry of
 * `config/shortcuts.ts` while it is mounted (`useShortcuts`), and the shortcut sheet lists only what is registered,
 * in the table's order. So the sheet can never advertise a key nothing on the page answers (a record that offers no
 * call has no C). One registry per shell (`AppShell` provides it); without one (a catalogue, a test) registering is a
 * no-op.
 */
import { getContext, setContext, untrack } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { SHORTCUTS, type Shortcut, type ShortcutId } from '#lib/config/shortcuts.ts';

export interface ShortcutRegistry {
	/** the registered shortcuts, in the table's order, each once */
	readonly live: readonly Shortcut[];
	/** registers `ids` until the returned function is called */
	add(ids: readonly ShortcutId[]): () => void;
}

export function createShortcutRegistry(): ShortcutRegistry {
	// how many mounted components answer each id
	const counts = new SvelteMap<ShortcutId, number>();
	const live = $derived(SHORTCUTS.filter((s) => (counts.get(s.id) ?? 0) > 0));
	return {
		get live() {
			return live;
		},
		add(ids) {
			for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
			return () => {
				for (const id of ids) {
					const n = (counts.get(id) ?? 0) - 1;
					if (n > 0) counts.set(id, n);
					else counts.delete(id);
				}
			};
		}
	};
}

const KEY = Symbol('shortcut-registry');

/** The shell's registry, created and put in context (AppShell). */
export function provideShortcuts(): ShortcutRegistry {
	const registry = createShortcutRegistry();
	setContext(KEY, registry);
	return registry;
}

/** The shell's registry, when there is one. */
export function getShortcuts(): ShortcutRegistry | undefined {
	return getContext<ShortcutRegistry | undefined>(KEY);
}

/** Registers the shortcuts `ids()` names while the calling component is mounted (and follows them as they change). */
export function useShortcuts(ids: () => readonly ShortcutId[]): void {
	const registry = getShortcuts();
	if (!registry) return;
	$effect(() => {
		const list = ids();
		// the count it reads and writes is not what the effect follows: only `ids`
		return untrack(() => registry.add(list));
	});
}
