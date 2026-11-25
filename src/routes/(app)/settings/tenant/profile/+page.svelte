<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Card } from '#lib/components/ui/index.ts';
	import { TenantProfileForm } from '#lib/features/tenant/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { TENANT_SECTION_PERMISSION } from '#lib/config/tenant-sections.ts';
	import { getShellContext } from '#lib/layouts/shell-context.svelte.ts';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// what this page tells the top bar: its crumb, and that it carries a filled main action of its own (Save
	// changes, on screen only for a caller who may press it), so New steps back to tonal. The shell clears both
	// when the route changes.
	const shell = getShellContext();
	$effect(() => {
		shell.setPrimaryAction(session.can(TENANT_SECTION_PERMISSION.profile));
		shell.setCrumbs([{ label: $_('pages.tenant.tabs.profile') }]);
	});
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>Profile</Card.Title>
		<Card.Description>
			The legal entity name and the friendly display name shown across the LeadKart UI and on
			outbound communications.
		</Card.Description>
	</Card.Header>
	<Card.Content>
		<TenantProfileForm tenant={data.tenant} form={form ?? undefined} />
	</Card.Content>
</Card.Root>
