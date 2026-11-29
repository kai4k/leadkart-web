<script lang="ts">
	/**
	 * The permissions a role grants, as text, for a caller who may not change the role: grouped by module like the
	 * grid, each scope tier beside its name. Plain text, no disabled editors: there is nothing here to operate.
	 */
	import { groupedCatalogue } from '../permissions-catalogue.ts';
	import ScopeTierChip from './ScopeTierChip.svelte';

	let { permissions }: { permissions: readonly string[] } = $props();

	const groups = $derived(
		Array.from(groupedCatalogue().entries()).flatMap(([group, entries]) => {
			const granted = entries.filter((e) => permissions.includes(e.name));
			return granted.length > 0 ? [[group, granted] as const] : [];
		})
	);
</script>

<div class="stack stack-relaxed">
	{#each groups as [group, entries] (group)}
		<section class="stack stack-tight">
			<h3 class="h6 capitalize">{group}</h3>
			<ul class="stack stack-tight m-0 list-none ps-0">
				{#each entries as entry (entry.name)}
					<li class="cluster cluster-tight">
						<span class="label text-foreground font-mono text-xs">{entry.name}</span>
						<ScopeTierChip name={entry.name} />
						<span class="caption text-muted-foreground">{entry.description}</span>
					</li>
				{/each}
			</ul>
		</section>
	{:else}
		<p class="caption text-muted-foreground">This role grants no permissions.</p>
	{/each}
</div>
