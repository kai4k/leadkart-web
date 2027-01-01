<script lang="ts" generics="D, R extends ActiveListRow">
	/**
	 * ActiveListSection: a settings list of records that are switched off, never deleted (the company's bank accounts and
	 * GST rates). The section's heading with its add action, one intro line, then the read: a `ListRow` per record with
	 * its Active / Inactive `StatusPill` (one map, `active-state.ts`) and, for a manager, the section's own row actions
	 * followed by the record's Deactivate / Reactivate; nothing listed is the `EmptyState` the section names (`empty`
	 * reads the answer, so one that means "not ready yet" can say so, with `emptyAction` to act on it).
	 */
	import type { Snippet } from 'svelte';
	import QueryState, { type QueryLike } from '#lib/components/feedback/QueryState.svelte';
	import { Alert, Button, EmptyState, StatusPill } from '#lib/components/ui/index.ts';
	import { Icon, Plus } from '#lib/icons/index.ts';
	import ListRow from './ListRow.svelte';
	import {
		ACTIVE_STATE_OPTIONS,
		activeState,
		activeToggle,
		type ActiveListRow
	} from './active-state';

	type Props = {
		/** The section's heading, and its accessible name. */
		title: string;
		intro: string;
		query: QueryLike<D>;
		/** What is read, as it reads in a sentence ("GST rates"). */
		noun: string;
		rows: (data: D) => R[];
		/** Go answered only part of the list: the section says so. */
		cut?: (data: D) => boolean;
		/** May add and switch: the add action, the row actions and each switch show only then. */
		manage: boolean;
		addLabel: string;
		addDisabled?: boolean;
		onAdd: () => void;
		onToggle: (row: R) => void;
		/** A switch on its way (its button shows the progress). */
		toggling?: (row: R) => boolean;
		/** The section's own actions on a row, before its switch (a bank account's Change). */
		actions?: Snippet<[R]>;
		// oxlint-disable-next-line typescript/no-explicit-any -- EmptyState's own icon type
		empty: (data: D) => { icon: any; title: string; description: string };
		emptyAction?: Snippet<[D]>;
		'data-testid'?: string;
	};
	let {
		title,
		intro,
		query,
		noun,
		rows,
		cut,
		manage,
		addLabel,
		addDisabled = false,
		onAdd,
		onToggle,
		toggling,
		actions,
		empty,
		emptyAction,
		'data-testid': testid
	}: Props = $props();
</script>

<section class="stack" aria-label={title} data-testid={testid}>
	<div class="flex items-center gap-2">
		<h2 class="h5 flex-1">{title}</h2>
		{#if manage}
			<Button size="sm" disabled={addDisabled} onclick={onAdd}>
				<Icon icon={Plus} size="xs" />
				{addLabel}
			</Button>
		{/if}
	</div>
	<p class="text-muted-foreground text-sm">{intro}</p>

	<QueryState {query} {noun}>
		{#snippet children(data)}
			{#each rows(data) as row (row.id)}
				<!-- the name stays readable on a phone: it wraps, and the actions stack -->
				<ListRow wrap>
					{#snippet title()}{row.title}{/snippet}
					{#snippet sub()}{row.sub}{/snippet}
					{#snippet meta()}
						<StatusPill value={activeState(row.active)} options={ACTIVE_STATE_OPTIONS} />
					{/snippet}
					{#snippet amount()}
						{#if manage}
							<span class="flex flex-col items-end gap-1 sm:flex-row">
								{@render actions?.(row)}
								<Button
									size="sm"
									variant="ghost"
									aria-label="{activeToggle(row.active)} {row.name ?? row.title}"
									loading={toggling?.(row) ?? false}
									onclick={() => onToggle(row)}
								>
									{activeToggle(row.active)}
								</Button>
							</span>
						{/if}
					{/snippet}
				</ListRow>
			{:else}
				{@const copy = empty(data)}
				<EmptyState icon={copy.icon} title={copy.title} description={copy.description}>
					{#snippet action()}{@render emptyAction?.(data)}{/snippet}
				</EmptyState>
			{/each}
			{#if cut?.(data)}
				<Alert variant="tray" tone="info">
					Only the first {rows(data).length}
					{noun} are listed: there are more.
				</Alert>
			{/if}
		{/snippet}
	</QueryState>
</section>
