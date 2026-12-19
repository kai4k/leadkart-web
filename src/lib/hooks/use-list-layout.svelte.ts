/**
 * `createListLayout` — the rows-or-register choice of a list and the register's shown columns. The register needs the
 * room of three panes (`--container-pane-3`): under that width the list is rows only and the switch is not offered.
 * The choice is kept while the page is open, so widening the window brings the register back.
 */
import type { Attachment } from 'svelte/attachments';
import type { ListLayout } from '#lib/components/data/ListToolbar.svelte';
import { createContainerStep } from './use-container-step.svelte';

export interface ListLayoutState {
	/** Put on the element whose width decides: the app's frame. */
	readonly attach: Attachment<HTMLElement>;
	/** The layout in force. */
	readonly value: ListLayout;
	/** `ListToolbar`'s `layout`: left out where the register has no room. */
	readonly toggle: { value: ListLayout; set: (value: ListLayout) => void } | undefined;
	columns: string[];
}

export function createListLayout(
	columns: readonly string[],
	initial: ListLayout = 'list'
): ListLayoutState {
	const room = createContainerStep(['--container-pane-3']);
	let chosen = $state<ListLayout>(initial);
	let shown = $state([...columns]);
	const set = (value: ListLayout) => void (chosen = value);
	return {
		attach: room.attach,
		get value() {
			return room.value > 0 ? chosen : 'list';
		},
		get toggle() {
			return room.value > 0 ? { value: chosen, set } : undefined;
		},
		get columns() {
			return shown;
		},
		set columns(ids) {
			shown = ids;
		}
	};
}
