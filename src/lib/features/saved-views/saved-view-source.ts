/** What the menu needs of a list: its `createListState` and, where it has a register, its layout. */
import type { ListState } from '#lib/hooks/use-list-state.svelte.ts';
import type { ListLayoutState } from '#lib/hooks/use-list-layout.svelte.ts';

export interface ViewSource {
	// the filter types differ per list; the menu reads them by the keys the config declares
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	list: ListState<any, any>;
	layout?: ListLayoutState;
}
