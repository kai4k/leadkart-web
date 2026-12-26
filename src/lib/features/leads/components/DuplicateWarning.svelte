<script lang="ts">
	/** Leads that already hold the mobile or GSTIN being typed. It warns and never blocks. */
	import { resolve } from '$app/paths';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { duplicateCheckQuery } from '../queries';
	import { DUPLICATE_REASON_LABEL } from '../view-models';

	let { phone, gstin }: { phone?: string; gstin?: string } = $props();

	// only whole values: a part typed number matches nothing
	const found = duplicateCheckQuery(() => ({
		phone: /^\+91\d{10}$/.test(phone ?? '') ? phone : undefined,
		gstin: gstin?.length === 15 ? gstin.toUpperCase() : undefined
	}));
</script>

{#if found.data && (found.data.items.length > 0 || found.data.hidden_matches > 0)}
	<Alert variant="tray" tone="warning">
		<p>This may already be a lead.</p>
		<ul class="stack stack-tight">
			{#each found.data.items as d (d.id)}
				<li>
					<Button variant="link" size="sm" href={resolve('/(app)/leads/[id=uuid]', { id: d.id })}>
						{d.contact_name}
					</Button>
					{d.reasons.map((r) => DUPLICATE_REASON_LABEL[r] ?? r).join(', ')}
				</li>
			{/each}
		</ul>
		{#if found.data.hidden_matches > 0}
			<p>{found.data.hidden_matches} held by others. Ask your manager.</p>
		{/if}
	</Alert>
{/if}
