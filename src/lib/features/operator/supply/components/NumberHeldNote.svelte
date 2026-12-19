<script lang="ts">
	/** What a `contact_duplicate` refusal names, with the way to it. A catalogue lead has no page of its own here yet. */
	import { resolve } from '$app/paths';
	import { Alert } from '#lib/components/ui/index.ts';
	import type { NumberHolder } from '#lib/api/errors.ts';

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
	{/if}
</Alert>
