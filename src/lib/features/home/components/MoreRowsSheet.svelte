<script lang="ts">
	/**
	 * MoreRowsSheet: the whole list behind a Home card's "N more to do" (Today shows its five most urgent kinds; the
	 * sheet shows every one, nothing is hidden). A side sheet on the milk material like every other sheet: Escape and
	 * the close button give focus back to the button that opened it. Each row is the card's own row, a link into its
	 * app.
	 */
	import * as Sheet from '#lib/components/ui/sheet/index.ts';
	import type { AppKey } from '#lib/config/nav.ts';
	import type { RowView } from '../row-views.ts';
	import RowList from './RowList.svelte';

	type Props = {
		open: boolean;
		title: string;
		rows: readonly RowView[];
		/** The card's app: where a row with no app of its own leads. */
		app: AppKey;
	};
	let { open = $bindable(false), title, rows, app }: Props = $props();
</script>

<Sheet.Root bind:open>
	<Sheet.Content size="md" data-part="more-rows-sheet">
		<Sheet.Header class="border-border border-b pe-14">
			<Sheet.Title>{title}</Sheet.Title>
		</Sheet.Header>
		<Sheet.Body>
			<RowList {rows} {app} empty="" />
		</Sheet.Body>
	</Sheet.Content>
</Sheet.Root>
