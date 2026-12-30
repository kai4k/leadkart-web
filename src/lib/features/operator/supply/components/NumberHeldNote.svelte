<script lang="ts">
	/** Who else holds a number, with the way to them. A catalogue lead is linked only for who may read it. */
	import { resolve } from '$app/paths';
	import { Alert } from '#lib/components/ui/index.ts';
	import type { NumberHolder } from '#lib/api/api-errors.ts';
	import { P, session } from '#lib/features/auth/index.ts';

	let { holder }: { holder: NumberHolder } = $props();
</script>

<Alert variant="tray" tone="warning">
	{#if holder.kind === 'contact'}
		This number already belongs to another contact.
		<a
			class="text-primary-text underline"
			href={resolve('/(app)/supply/[view=supplyview]/[[id=uuid]]', {
				view: 'contacts',
				id: holder.id
			})}
		>
			Open that contact
		</a>
	{:else}
		This number already belongs to a catalogue lead.
		{#if session.canAny(P.platformMarketplaceCatalogueManage)}
			<a
				class="text-primary-text underline"
				href={resolve('/(app)/supply/[view=supplyview]/[[id=uuid]]', {
					view: 'catalogue',
					id: holder.id
				})}
			>
				Open that lead
			</a>
		{/if}
	{/if}
</Alert>
