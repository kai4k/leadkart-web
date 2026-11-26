<script lang="ts">
	/**
	 * ReassignmentHistory — vertical timeline of AssignmentHistory rows.
	 * Each entry shows the membership transition + reason. The membership ids become names through
	 * `GET /users/names` (the caller passes the lookup; a member who left reads "(left)", an id Go does not
	 * resolve is "Unknown member": a raw id is never shown).
	 */
	import { Timeline, Skeleton, EmptyState } from '#lib/components/ui/index.ts';
	import { Icon, UserCheck } from '#lib/icons/index.ts';
	import type { AssignmentHistoryDto } from '../schemas';
	import { relativeTime } from '#lib/utils/format.ts';
	import { attributionName } from '#lib/features/users/view-models-lifecycle.ts';
	import type { MemberName } from '#lib/features/users/schemas.ts';

	type Props = {
		items: AssignmentHistoryDto[];
		state: 'pending' | 'error' | 'empty' | 'ready';
		/** Names by membership id; absent until the lookup lands. */
		names?: ReadonlyMap<string, MemberName>;
	};

	let { items, state, names = new Map() }: Props = $props();

	function who(id: string | null | undefined): string {
		return id ? attributionName(names, id) : '—';
	}
</script>

{#if state === 'pending'}
	<div class="stack stack-tight">
		{#each [0, 1] as i (i)}
			<Skeleton class="h-12 w-full rounded-md" />
		{/each}
	</div>
{:else if state === 'empty'}
	<EmptyState
		icon={UserCheck}
		title="No reassignments"
		description="The lead has only had its original owner."
	/>
{:else}
	<Timeline.Root data-testid="assignment-history-timeline">
		{#each items as h (h.id)}
			<Timeline.Item
				icon={UserCheck}
				iconAccent="primary"
				title={`Reassigned · ${who(h.from_membership_id)} → ${who(h.to_membership_id)}`}
				time={relativeTime(h.assigned_at)}
				datetime={h.assigned_at}
			>
				{#if h.reason}
					<p class="body-sm text-muted-foreground">{h.reason}</p>
				{/if}
				<p class="caption text-subtle-foreground">By {who(h.assigned_by_membership_id)}</p>
			</Timeline.Item>
		{/each}
	</Timeline.Root>
{/if}

<span class="hidden"><Icon icon={UserCheck} size="xs" /></span>
