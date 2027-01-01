<script lang="ts">
	/**
	 * One switch per notification category: on, it arrives; off, Go writes no new notice of it for the caller. The
	 * sign-in safety notices (`mutable: false`) stay on. A category this build does not know has no name, so no row.
	 */
	import { _ } from 'svelte-i18n';
	import { Skeleton } from '#lib/components/ui/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import Switch from '#lib/components/form/Switch.svelte';
	import { CATEGORIES } from '../notification-categories.ts';
	import { preferenceMutation, preferencesQuery } from '../queries.ts';
	import type { NotificationPreferenceDto } from '../schemas.ts';

	/** Without `notifications.inbox.manage` the switches only show. */
	let { canManage }: { canManage: boolean } = $props();

	const preferences = preferencesQuery();
	const save = preferenceMutation();
	const rows = $derived(
		(preferences.data ?? []).filter((p) => Object.hasOwn(CATEGORIES, p.category))
	);

	/** The switch follows the click while the write is on its way, and falls back to Go's answer. */
	function arrives(p: NotificationPreferenceDto): boolean {
		return save.isPending && save.variables?.category === p.category
			? !save.variables.muted
			: !p.muted;
	}
</script>

<QueryState query={preferences} noun="notification preferences">
	{#snippet skeleton()}
		{#each [0, 1, 2] as i (i)}
			<Skeleton class="h-8 w-full rounded-md" />
		{/each}
	{/snippet}
	<ul class="grid gap-4">
		{#each rows as p (p.category)}
			<li>
				<Switch
					label={$_(CATEGORIES[p.category as keyof typeof CATEGORIES].labelKey)}
					hint={p.mutable ? undefined : $_('notifications.preferences.alwaysOn')}
					disabled={!canManage || !p.mutable || save.isPending}
					bind:checked={() => arrives(p), (on) => save.mutate({ category: p.category, muted: !on })}
				/>
			</li>
		{/each}
	</ul>
</QueryState>
