<script lang="ts">
	/**
	 * One level of the org tree, read lazily: the members of the level are keyset-paged by Go (`GET /users` with
	 * `manager=none`, `reports_to=` or `manager=left`) and a member's own level is read only when the member is
	 * expanded, so the tree never holds the company. Names of a leaver's former reports come from the cached names
	 * query. A member opens in the pane beside the tree through `onOpen` (never a link: no member id in the URL).
	 * Recursive by design: an expanded member renders its own level with this component.
	 */
	import { SvelteSet } from 'svelte/reactivity';
	import { getListErrorMessage } from '#lib/api/error-messages.ts';
	import { ListRow } from '#lib/components/data/index.ts';
	import LoadingState from '#lib/components/feedback/LoadingState.svelte';
	import { Alert, Button, Skeleton, StatusPill } from '#lib/components/ui/index.ts';
	import { ChevronRight, Icon } from '#lib/icons/index.ts';
	import { displayName, USER_STATUS_OPTIONS } from '#lib/features/auth/index.ts';
	import { memberNamesQuery, membersList } from '../queries';
	import { orgLevelParams, type OrgLevel } from '../view-models-hierarchy';
	import { attributionName } from '../view-models-lifecycle';
	import OrgTreeNode from './OrgTreeNode.svelte';

	type Props = {
		level: OrgLevel;
		/** The member open beside the tree. */
		openId: string | null;
		onOpen: (membershipId: string) => void;
		/** Said when the level has nobody; `null` renders nothing for an empty level (the leavers section). */
		empty: string | null;
		/** A section heading and its hint, shown only while the level has members (the leavers section). */
		heading?: { title: string; hint: string };
	};
	let { level, openId, onOpen, empty, heading }: Props = $props();

	const list = membersList(() => orgLevelParams(level));
	const expanded = new SvelteSet<string>();

	// a leaver's former reports sit here with the manager who left: named from the ids, never shown as ids
	const managers = memberNamesQuery(
		() => list.items.flatMap((m) => (m.reports_to ? [m.reports_to] : [])),
		() => level.kind === 'leavers'
	);
	const managerNames = $derived(managers.data ?? new Map());

	function toggle(id: string) {
		if (!expanded.delete(id)) expanded.add(id);
	}
</script>

{#if list.state === 'pending'}
	<LoadingState label="Loading members" class="gap-1">
		<Skeleton class="h-12 w-full rounded-md" />
		<Skeleton class="h-12 w-full rounded-md" />
	</LoadingState>
{:else if list.state === 'error'}
	<Alert variant="destructive" title="Couldn't load members">
		<div class="stack stack-tight">
			<p>{getListErrorMessage(list.query.error, 'members')}</p>
			<div>
				<Button variant="ghost" size="sm" onclick={() => void list.query.refetch()}>
					Try again
				</Button>
			</div>
		</div>
	</Alert>
{:else if list.state === 'empty'}
	{#if empty !== null}
		<p class="text-muted-foreground text-meta px-2 py-1">{empty}</p>
	{/if}
{:else}
	{#if heading}
		<h3 class="h6 mt-2">{heading.title}</h3>
		<p class="text-muted-foreground text-meta">{heading.hint}</p>
	{/if}
	<ul class="m-0 flex list-none flex-col gap-1 p-0">
		{#each list.items as member (member.membership_id)}
			{@const open = expanded.has(member.membership_id)}
			{@const name = displayName(member)}
			<li class="min-w-0">
				<div class="flex items-center gap-1">
					<Button
						variant="ghost"
						size="icon-sm"
						aria-expanded={open}
						aria-label={`${open ? 'Hide' : 'Show'} the reports of ${name}`}
						onclick={() => toggle(member.membership_id)}
					>
						<Icon
							icon={ChevronRight}
							size="sm"
							class={open ? 'rotate-90 transition-transform' : 'transition-transform'}
						/>
					</Button>
					<div class="min-w-0 flex-1">
						<ListRow
							current={member.membership_id === openId}
							onclick={() => onOpen(member.membership_id)}
						>
							{#snippet title()}{name}{/snippet}
							{#snippet sub()}{level.kind === 'leavers'
									? `Reports to ${attributionName(managerNames, member.reports_to)}`
									: member.designation || member.email}{/snippet}
							{#snippet amount()}<StatusPill
									value={member.status}
									options={USER_STATUS_OPTIONS}
								/>{/snippet}
						</ListRow>
					</div>
				</div>
				{#if open}
					<div class="border-border ms-4 mt-1 border-s ps-3">
						<OrgTreeNode
							level={{ kind: 'reports', managerId: member.membership_id }}
							{openId}
							{onOpen}
							empty="Nobody reports to this member."
						/>
					</div>
				{/if}
			</li>
		{/each}
	</ul>
	{#if list.hasNextPage}
		<div class="pt-1">
			<Button
				variant="ghost"
				size="sm"
				loading={list.isFetchingNextPage}
				focusableWhileLoading
				onclick={() => void list.query.fetchNextPage()}
			>
				Show more
			</Button>
		</div>
	{/if}
{/if}
