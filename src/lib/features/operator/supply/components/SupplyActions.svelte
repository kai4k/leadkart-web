<script lang="ts">
	/** The ways contacts come in, above each contact list: a file, or one by one. */
	import { resolve } from '$app/paths';
	import ImportAction from '#lib/components/data/ImportAction.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { NAV_ROUTES } from '#lib/config/nav.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { Icon, Plus } from '#lib/icons/index.ts';

	let { onAdd, quiet = false }: { onAdd?: () => void; quiet?: boolean } = $props();
</script>

<ImportAction
	route={NAV_ROUTES.supplyUpload}
	caps={session.capabilities}
	inTenantContext={session.inTenantContext}
	href={resolve('/(app)/supply/upload')}
	label="Upload contacts"
/>
{#if onAdd}
	<Button size="sm" variant={quiet ? 'secondary' : 'primary'} onclick={onAdd}>
		<Icon icon={Plus} size="xs" /> Add contact
	</Button>
{/if}
