<script lang="ts">
	/**
	 * LinkedRecords: the "related" chips of a record (an order's lead, a lead's orders, a setting's page):
	 * one named `<nav>` holding a list of links, each with its app pebble (xs) when it has an `app`. The pebble
	 * is decorative; the link is named by its label. An empty list renders nothing (no empty landmark).
	 */
	import AppPebble from '#lib/components/ui/AppPebble.svelte';
	import type { AppKey } from '#lib/config/nav.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';

	type Props = {
		items: { href: string; label: string; app?: AppKey }[];
		/** names the nav landmark ("Related") */
		label: string;
	};
	let { items, label }: Props = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller passes resolved paths -->
{#if items.length > 0}
	<nav aria-label={label}>
		<ul class="m-0 flex list-none flex-wrap gap-2 p-0">
			{#each items as item (`${item.href}\n${item.label}`)}
				<li class="min-w-0">
					<a
						href={item.href}
						class="material-clay-sm rounded-control text-foreground hover:bg-muted focus-visible:ring-ring inline-flex max-w-full items-center gap-2 py-1 ps-1 pe-3 text-sm outline-none focus-visible:ring-2"
					>
						{#if item.app}<AppPebble app={item.app} icon={APP_ICONS[item.app]} size="xs" />{/if}
						<span class="min-w-0 truncate">{item.label}</span>
					</a>
				</li>
			{/each}
		</ul>
	</nav>
{/if}
<!-- eslint-enable svelte/no-navigation-without-resolve -->
