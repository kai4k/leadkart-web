<script lang="ts">
	import { Card } from '#lib/components/ui/index.ts';
	import { TenantDisplayPreferencesForm } from '#lib/features/tenant/tenant-screens.ts';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>Display preferences</Card.Title>
		<Card.Description>
			Locale, time zone, date format, and currency control how data appears in LeadKart and on
			emails and invoices.
		</Card.Description>
	</Card.Header>
	<Card.Content>
		<TenantDisplayPreferencesForm tenant={data.tenant} form={form ?? undefined} />
	</Card.Content>
</Card.Root>
