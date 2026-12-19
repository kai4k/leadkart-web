<!-- src/lib/components/data/BulkActionBar.svelte -->
<script lang="ts" module>
	import type { Component } from 'svelte';

	export interface BulkActionSubItem {
		id: string;
		label: string;
		onClick: () => void | Promise<void>;
	}

	export interface BulkAction {
		id: string;
		label: string;
		icon?: Component;
		/** the inline bar's word for it ("Stage"); `label` stays the full name, the aria-label and the More menu's */
		shortLabel?: string;
		variant?: 'default' | 'danger';
		/**
		 * Direct action. Mutually exclusive with `subActions` — supplying
		 * both is a programmer error and surfaces a runtime warning. The
		 * action renders as a simple button when `onClick` is set.
		 */
		onClick?: () => void | Promise<void>;
		/**
		 * Sub-action dropdown (Linear bulk-bar canon). When present the
		 * action renders as a Dropdown.Trigger button; clicking opens a
		 * menu listing each sub-item, and selecting a sub-item fires its
		 * own `onClick`. Sub-action items do NOT carry their own confirm
		 * — wrap with a confirm dialog in the sub-item handler if needed.
		 */
		subActions?: ReadonlyArray<BulkActionSubItem>;
		/**
		 * Optional confirm dialog gate. When set the action button
		 * opens a `<ConfirmDialog>` whose Confirm wires through to
		 * `onClick`. Ignored when `subActions` is set.
		 */
		confirm?: { title: string; description?: string; confirmLabel?: string };
		/** Disable the action while another mutation is in flight. */
		disabled?: boolean;
	}
</script>

<script lang="ts" generics="TItem extends import('#lib/hooks/index.ts').SelectableItem">
	import type { BulkSelection } from '#lib/hooks/index.ts';
	import { _ } from 'svelte-i18n';
	import { Button, ConfirmDialog, Dropdown } from '#lib/components/ui/index.ts';
	import { Icon, ChevronDown, MoreHorizontal, X } from '#lib/icons/index.ts';
	import { getShellBottomSlot } from '#lib/layouts/shell-bottom-slot.svelte.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { focusListRegion } from './focus-list';
	import { createContainerStep } from '#lib/hooks/use-container-step.svelte.ts';

	/**
	 * BulkActionBar — sticky bottom action bar that appears once the
	 * selection set is non-empty. Mirrors Gmail / Linear / Stripe
	 * dashboard conventions: a single horizontal row with a count
	 * marker, action buttons, and a "Clear selection" link on the
	 * right.
	 *
	 * On desktop the bar is a solid clay capsule that sticks to the bottom of the list. Glass is only the top bar, the
	 * dock and the overlays (spec 4.3), so nothing filtered sits inside the scrolling screen and the bar adds no
	 * blur layer however many rows scroll under it.
	 *
	 * On the phone shell it takes the tab bar's place instead (the shell's bottom slot): while rows are selected
	 * it claims the slot and the tab bar draws this same content in its own glass capsule, so the bottom edge holds
	 * one bar and one glass layer. Everywhere else (and outside
	 * the shell) it stays where the list put it.
	 *
	 * `role="status"` + `aria-live="polite"` so screen readers
	 * announce the selection count as it changes.
	 */

	type Props = {
		selection: BulkSelection<TItem>;
		actions: BulkAction[];
		class?: string;
		/**
		 * The bar announces its own count (a live region that mounts with its text: often not read the first time).
		 * An owner with a live region of its own that outlives the bar (ListPane) turns this off.
		 */
		announce?: boolean;
	};

	let { selection, actions, class: className = '', announce = true }: Props = $props();

	// The inline bar is one row and reads its own width against the `--container-bulk-*` steps: one action is inline
	// below `bulk-2` (two when there are only two: no More then), two from `bulk-2`, the third from `bulk-3`, the rest
	// from `bulk-4`. What does not fit is in the More menu, which goes away once all are inline. ONE source for the
	// buttons and the menu (the menu is portalled out of the bar, so no CSS container query could drive it).
	const width = createContainerStep([
		'--container-bulk-2',
		'--container-bulk-3',
		'--container-bulk-4'
	]);
	const inlineCount = $derived(
		width.value === 0 ? (actions.length <= 2 ? actions.length : 1) : width.value + 1
	);
	const placed = $derived(
		actions.map((action, index) => ({
			action,
			inline: index < inlineCount || Boolean(action.subActions)
		}))
	);
	const overflow = $derived(placed.filter((p) => !p.inline).map((p) => p.action));

	let pendingConfirm: BulkAction | null = $state(null);
	let runningId: string | null = $state(null);

	// on a phone the bar is drawn by the tab bar, in its place
	const slot = getShellBottomSlot();
	const inSlot = $derived(selection.count > 0 && Boolean(slot?.phone));
	$effect(() => {
		if (!inSlot || !slot) return;
		return slot.claim('bulk', phoneBar);
	});

	// Validate at construction time — a misconfigured action should be
	// surfaced early in dev (silent in prod via dead-code elimination).
	$effect(() => {
		for (const a of actions) {
			if (a.subActions && a.onClick) {
				console.warn(
					`[BulkActionBar] action "${a.id}" sets both onClick and subActions — subActions wins. Drop onClick to silence.`
				);
			}
		}
	});

	// the focus rule's wait ends with the bar (a dialog that never closes must not keep an observer alive)
	const leaving = new AbortController();
	$effect(() => () => leaving.abort());

	// A confirm is about the rows that are selected. When the selection is emptied under it (the search
	// changed, the page changed) there is nothing left to confirm: the dialog closes instead of staying
	// open with a Confirm button that would send nothing.
	$effect(() => {
		if (selection.count === 0 && runningId === null && pendingConfirm !== null) {
			pendingConfirm = null;
			void focusListRegion(leaving.signal);
		}
	});

	async function runAction(action: BulkAction) {
		if (action.confirm) {
			pendingConfirm = action;
			return;
		}
		if (!action.onClick) return;
		runningId = action.id;
		try {
			await action.onClick();
		} finally {
			runningId = null;
		}
	}

	async function runSubAction(parentId: string, sub: BulkActionSubItem) {
		runningId = parentId;
		try {
			await sub.onClick();
		} finally {
			runningId = null;
		}
	}

	async function confirmCurrent() {
		const a = pendingConfirm;
		if (!a || !a.onClick) return;
		runningId = a.id;
		try {
			await a.onClick();
		} finally {
			runningId = null;
			pendingConfirm = null;
		}
	}
</script>

{#snippet subActionMenu(action: BulkAction)}
	<Dropdown.Root>
		<Dropdown.Trigger
			size="sm"
			variant={action.variant === 'danger' ? 'destructive' : 'secondary'}
			loading={runningId === action.id}
			disabled={action.disabled || runningId !== null}
		>
			{#if action.icon}
				<Icon icon={action.icon} size="sm" />
			{/if}
			{action.label}
			<Icon icon={ChevronDown} size="xs" />
		</Dropdown.Trigger>
		<Dropdown.Menu align="end">
			{#each action.subActions as sub (sub.id)}
				<Dropdown.Item onSelect={() => runSubAction(action.id, sub)}>
					{sub.label}
				</Dropdown.Item>
			{/each}
		</Dropdown.Menu>
	</Dropdown.Root>
{/snippet}

{#snippet phoneBar()}
	<p class="label text-foreground whitespace-nowrap" role="status" aria-live="polite">
		{$_('list.selected', { values: { count: selection.count } })}
	</p>

	<div
		class="cluster cluster-tight phone:min-w-0 phone:flex-1 phone:flex-nowrap phone:overflow-x-auto phone:py-1"
	>
		{#each actions as action (action.id)}
			{#if action.subActions && action.subActions.length > 0}
				{@render subActionMenu(action)}
			{:else}
				<Button
					size="sm"
					variant={action.variant === 'danger' ? 'destructive' : 'secondary'}
					loading={runningId === action.id}
					disabled={action.disabled || runningId !== null}
					aria-label={action.shortLabel ? action.label : undefined}
					onclick={() => runAction(action)}
				>
					{#if action.icon}
						<Icon icon={action.icon} size="sm" />
					{/if}
					{action.shortLabel ?? action.label}
				</Button>
			{/if}
		{/each}
	</div>

	<Button variant="ghost" size="sm" class="flex-none" onclick={() => selection.clear()}>
		{$_('list.clearSelection')}
	</Button>
{/snippet}

{#snippet inlineBar()}
	<p
		class="body-sm text-foreground whitespace-nowrap"
		role={announce ? 'status' : undefined}
		aria-live={announce ? 'polite' : undefined}
		aria-hidden={announce ? undefined : 'true'}
	>
		{$_('list.selectedCount', { values: { count: selection.count } })}
	</p>

	<div class="flex min-w-0 flex-1 items-center gap-1">
		{#each placed.filter((p) => p.inline) as { action } (action.id)}
			{#if action.subActions && action.subActions.length > 0}
				{@render subActionMenu(action)}
			{:else}
				<Button
					size="sm"
					variant={action.variant === 'danger' ? 'destructive' : 'secondary'}
					loading={runningId === action.id}
					disabled={action.disabled || runningId !== null}
					class="px-2"
					data-bulk-action
					aria-label={$_('list.bulkActionFor', {
						values: { action: action.label, count: selection.count }
					})}
					title={action.label}
					onclick={() => runAction(action)}
				>
					{#if action.icon}
						<Icon icon={action.icon} size="sm" />
					{/if}
					{action.shortLabel ?? action.label}
				</Button>
			{/if}
		{/each}

		{#if overflow.length > 0}
			<Dropdown.Root>
				<Dropdown.Trigger
					size="icon-sm"
					variant="secondary"
					data-bulk-more
					aria-label={$_('list.moreActions')}
					disabled={runningId !== null}
				>
					<Icon icon={MoreHorizontal} size="sm" />
				</Dropdown.Trigger>
				<Dropdown.Menu align="end">
					{#each overflow as action (action.id)}
						<Dropdown.Item disabled={action.disabled} onSelect={() => runAction(action)}>
							{action.label}
						</Dropdown.Item>
					{/each}
				</Dropdown.Menu>
			</Dropdown.Root>
		{/if}
	</div>

	<Button
		variant="ghost"
		size="icon-sm"
		class="flex-none"
		data-bulk-clear
		aria-label={$_('list.clearSelection')}
		onclick={() => {
			selection.clear();
			void focusListRegion(leaving.signal);
		}}
	>
		<Icon icon={X} size="sm" />
	</Button>
{/snippet}

{#if selection.count > 0 && !inSlot}
	<div
		{@attach width.attach}
		class={cn('sticky bottom-4 z-10 mx-auto w-full max-w-3xl', className)}
	>
		<div
			data-slot="bulk-bar"
			class="material-clay flex w-full items-center gap-2 rounded-full px-2 py-2"
		>
			{@render inlineBar()}
		</div>
	</div>
{/if}

{#if pendingConfirm?.confirm}
	{@const confirm = pendingConfirm.confirm}
	<ConfirmDialog
		open={true}
		title={confirm.title}
		description={confirm.description}
		confirmLabel={confirm.confirmLabel ?? pendingConfirm.label}
		variant={pendingConfirm.variant === 'danger' ? 'danger' : 'default'}
		loading={runningId === pendingConfirm.id}
		onConfirm={confirmCurrent}
		onOpenChange={(o) => {
			if (!o) pendingConfirm = null;
		}}
	/>
{/if}
