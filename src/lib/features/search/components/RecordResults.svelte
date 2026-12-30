<script lang="ts">
	/** The palette's records: one group per kind the company's record search answers, asked once typing pauses. */
	import { Button, Command } from '#lib/components/ui/index.ts';
	import { Icon } from '#lib/icons/index.ts';
	import { isApiError } from '#lib/api/api-errors.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { leadSearchParams } from '#lib/features/leads/index.ts';
	import { recordSearchQuery } from '#lib/features/search/queries.ts';
	import { recordGroups } from '#lib/features/search/view-models.ts';
	import { searchReady, serverSearchText } from '#lib/utils/search-text.ts';

	type Props = { q: string; onSelect: () => void };
	let { q, onSelect }: Props = $props();

	let settled = $state('');
	$effect(() => {
		const typed = q;
		const timer = setTimeout(() => (settled = typed), 200);
		return () => clearTimeout(timer);
	});
	const query = recordSearchQuery(() => serverSearchText(settled));

	const groups = $derived(
		query.data
			? recordGroups(query.data, Boolean(leadSearchParams(settled).phone), (p) => session.can(p))
			: []
	);
	// too short is not a failure: the palette already says how much to type
	const failed = $derived(
		query.isError && !(isApiError(query.error) && query.error.code === 'search_query_too_short')
	);
</script>

{#if searchReady(q)}
	{#if query.isPending}
		<p class="caption text-muted-foreground p-4">Searching…</p>
	{:else if failed}
		<div class="stack stack-tight p-4" role="alert">
			<p class="caption text-foreground">
				The search could not be completed, so records are not shown.
			</p>
			<div>
				<Button variant="secondary" size="sm" onclick={() => void query.refetch()}>
					Try again
				</Button>
			</div>
		</div>
	{:else if query.data}
		{#each groups as group (group.kind)}
			<Command.Group heading={group.heading}>
				{#each group.hits as hit (hit.id)}
					<Command.LinkItem value={`${group.kind}:${hit.id}`} href={hit.href} {onSelect}>
						<Icon icon={group.icon} size="sm" class="text-muted-foreground" />
						<span class="flex min-w-0 flex-1 flex-col">
							<span class="truncate font-medium">{hit.title}</span>
							<span class="caption text-muted-foreground truncate">{hit.subtitle}</span>
						</span>
					</Command.LinkItem>
				{/each}
			</Command.Group>
		{/each}
		{#if query.data.has_partial}
			<p class="caption text-muted-foreground p-4" role="status">Some results may be missing.</p>
		{:else if groups.length === 0}
			<p class="caption text-muted-foreground p-4">No matching records.</p>
		{/if}
	{/if}
{/if}
