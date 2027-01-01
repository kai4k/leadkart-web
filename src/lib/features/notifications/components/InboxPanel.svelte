<script lang="ts">
	/**
	 * The inbox body (the bell's glass overlay, and the same body on the phone): the notices of the company's
	 * business days, newest first, one heading per day. Presentational: it takes the grouped rows and tells its
	 * host what the person did (opened a row, dismissed one, marked all read, asked for older ones), so the
	 * catalogue can show every state without a network.
	 *
	 * A row is a link to its record (a button when it has none), and opening it is how it is read. Unread rows
	 * are heavier and carry a dot; the dot is decoration, so the row says "Unread" in words for assistive tech.
	 * The older pages load as the list scrolls (the sentinel) and by the "Show older" button, which is the way
	 * to them without a pointer.
	 *
	 * The chips narrow the LOADED notices to one kind (Go's list has no kind filter), and are offered once two
	 * kinds are loaded. While one is on, older pages load only by the button: a short filtered list would keep
	 * the sentinel in view and read the whole inbox.
	 */
	import { _ } from 'svelte-i18n';
	import LoadingState from '#lib/components/feedback/LoadingState.svelte';
	import { Alert, Button, EmptyState, Skeleton } from '#lib/components/ui/index.ts';
	import { ListRow, StatusChips } from '#lib/components/data/index.ts';
	import { Check, Icon, Inbox, X } from '#lib/icons/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { NOTICE_GROUPS, type NoticeGroup } from '../notification-categories.ts';
	import type { InboxGroup, InboxRow } from '../view-models.ts';

	let {
		groups,
		phase,
		error = null,
		unread,
		canManage = true,
		hasMore = false,
		loadingMore = false,
		status = '',
		sentinelRef = $bindable(null),
		rootRef = $bindable(null),
		onOpen,
		onDismiss,
		onMarkAllRead,
		onMore,
		onRetry,
		class: className
	}: {
		groups: InboxGroup[];
		/** The read: `empty` and `ready` both render the groups (an empty inbox says so). */
		phase: 'pending' | 'error' | 'empty' | 'ready';
		error?: string | null;
		/** How many are unread (Mark all read is offered while there are any). */
		unread: number;
		/** The caller may change the inbox (Go's `notifications.inbox.manage`): without it, no Dismiss and no Mark all read. */
		canManage?: boolean;
		hasMore?: boolean;
		loadingMore?: boolean;
		/** What the last action did, said once to assistive tech ("Notification dismissed"). */
		status?: string;
		sentinelRef?: HTMLElement | null;
		rootRef?: HTMLElement | null;
		/** A row was opened (its click: a link's may be taken over to open a record as page state). */
		onOpen: (row: InboxRow, event: MouseEvent) => void;
		onDismiss: (row: InboxRow) => void;
		onMarkAllRead: () => void;
		onMore?: () => void;
		onRetry?: () => void;
		class?: string;
	} = $props();

	let heading = $state<HTMLElement | null>(null);
	// two panels on one page (the catalogue beside the bell's) must not share ids
	const uid = $props.id();
	const titleId = `${uid}-title`;
	const dayId = (g: InboxGroup): string => `${uid}-day-${g.day}`;

	/** The kind the list is narrowed to; null is All. */
	let kind = $state<NoticeGroup | null>(null);
	const loadedKinds = $derived(new Set(groups.flatMap((g) => g.rows.map((r) => r.group))));
	const kindOptions = $derived(
		(Object.keys(NOTICE_GROUPS) as NoticeGroup[])
			// the chosen chip stays when its last notice is dismissed
			.filter((k) => loadedKinds.has(k) || k === kind)
			.map((k) => ({ value: k, label: $_(NOTICE_GROUPS[k]) }))
	);
	/** The days that have a notice to show, each with only those. */
	const shown = $derived(
		kind === null
			? groups
			: groups
					.map((g) => ({ ...g, rows: g.rows.filter((r) => r.group === kind) }))
					.filter((g) => g.rows.length > 0)
	);

	function showAll(): void {
		kind = null;
		// the button that held focus is gone
		heading?.focus();
	}

	/** The panel's own heading takes focus back when the row that held it is gone. */
	export function focusHeading(): void {
		heading?.focus();
	}

	const dayLabel = (g: InboxGroup): string =>
		g.relative === 'today'
			? $_('notifications.today')
			: g.relative === 'yesterday'
				? $_('notifications.yesterday')
				: formatDate(g.day);
</script>

{#snippet older()}
	<Button variant="ghost" size="sm" loading={loadingMore} onclick={onMore}>
		{$_('notifications.showOlder')}
	</Button>
{/snippet}

<section
	data-part="inbox"
	aria-labelledby={titleId}
	class={cn('flex min-h-0 flex-1 flex-col gap-2', className)}
>
	<header class="flex items-center justify-between gap-2 px-1">
		<h2
			id={titleId}
			bind:this={heading}
			tabindex="-1"
			class="h6 text-foreground focus-visible:ring-ring outline-none focus-visible:ring-2"
		>
			{$_('notifications.title')}
		</h2>
		{#if canManage}
			<Button variant="ghost" size="sm" disabled={unread === 0} onclick={onMarkAllRead}>
				<Icon icon={Check} size="sm" />
				{$_('notifications.markAllRead')}
			</Button>
		{/if}
	</header>

	<!-- what the last action did, said once and politely -->
	<p role="status" class="sr-only">{status}</p>
	<!-- the filtered-empty state, in a region that outlives it so it is read -->
	<p role="status" class="sr-only">
		{kind !== null && shown.length === 0 ? $_('notifications.filter.none') : ''}
	</p>

	{#if (phase === 'ready' && loadedKinds.size > 1) || kind !== null}
		<div class="px-1">
			<StatusChips
				label={$_('notifications.filter.label')}
				allLabel={$_('notifications.filter.all')}
				options={kindOptions}
				value={kind}
				onChange={(value) => (kind = value as NoticeGroup | null)}
			/>
		</div>
	{/if}

	{#if kind !== null && hasMore}
		<p class="caption text-muted-foreground px-1">{$_('notifications.filter.loadedOnly')}</p>
	{/if}

	<div bind:this={rootRef} class="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
		{#if phase === 'pending'}
			<LoadingState label={$_('notifications.loading')} class="stack-tight p-2">
				<Skeleton class="h-10 w-full" shape="rect" />
				<Skeleton class="h-10 w-full" shape="rect" />
				<Skeleton class="h-10 w-3/4" shape="rect" />
			</LoadingState>
		{:else if phase === 'error'}
			<Alert variant="destructive" title={$_('notifications.couldntLoad')}>
				<div class="stack stack-tight">
					{#if error}<p>{error}</p>{/if}
					{#if onRetry}
						<div>
							<Button variant="ghost" size="sm" onclick={onRetry}>
								{$_('common.query.tryAgain')}
							</Button>
						</div>
					{/if}
				</div>
			</Alert>
		{:else if groups.length === 0 && !hasMore}
			<EmptyState
				icon={Inbox}
				title={$_('notifications.empty.title')}
				description={$_('notifications.empty.description')}
				class="py-8"
			/>
		{:else}
			{#if kind !== null && shown.length === 0}
				<EmptyState icon={Inbox} title={$_('notifications.filter.none')} class="py-8">
					{#snippet action()}
						<Button variant="ghost" size="sm" onclick={showAll}>
							{$_('notifications.filter.showAll')}
						</Button>
					{/snippet}
				</EmptyState>
			{/if}
			{#each shown as group (group.day)}
				<section aria-labelledby={dayId(group)} class="stack stack-tight">
					<h3 id={dayId(group)} class="px-3 pt-2 overline">
						{dayLabel(group)}
					</h3>
					<ul class="stack stack-tight">
						{#each group.rows as row (row.id)}
							<li>
								<ListRow href={row.href ?? undefined} onclick={(event) => onOpen(row, event)}>
									{#snippet leading()}
										<span
											class="material-clay-sm text-foreground relative inline-grid size-9 place-items-center rounded-full"
										>
											<Icon icon={row.icon} size="sm" />
											{#if row.unread}
												<span
													aria-hidden="true"
													class="bg-primary-indicator absolute -end-0.5 -top-0.5 size-2.5 rounded-full"
												></span>
											{/if}
										</span>
									{/snippet}
									{#snippet title()}
										<span class={row.unread ? 'font-semibold' : 'font-normal'}>
											{#if row.unread}<span class="sr-only">
													{`${$_('notifications.unread')}: `}
												</span>{/if}{row.title}
										</span>
									{/snippet}
									{#snippet sub()}
										{row.body ?? $_(row.categoryKey)}
									{/snippet}
									{#snippet meta()}
										{row.time}
									{/snippet}
									{#snippet trailing()}
										{#if canManage}
											<Button
												variant="ghost"
												size="icon-sm"
												aria-label={$_('notifications.dismiss', { values: { title: row.title } })}
												onclick={() => onDismiss(row)}
											>
												<Icon icon={X} size="sm" />
											</Button>
										{/if}
									{/snippet}
								</ListRow>
							</li>
						{/each}
					</ul>
				</section>
			{/each}
			{#if hasMore}
				<!-- only the unfiltered list loads by scrolling (see above) -->
				{#if kind === null}
					<div bind:this={sentinelRef} class="flex justify-center py-2">{@render older()}</div>
				{:else}
					<div class="flex justify-center py-2">{@render older()}</div>
				{/if}
			{/if}
		{/if}
	</div>
</section>
