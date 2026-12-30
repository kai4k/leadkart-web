<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { DrugLicencesPanel } from '#lib/features/tenant/tenant-screens.ts';
	import { getShellContext } from '#lib/layouts/shell-context.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const shell = getShellContext();
	$effect(() => {
		shell.setCrumbs([{ label: $_('pages.tenant.tabs.licences') }]);
	});
</script>

<svelte:head><title>Drug licences · Tenant Settings · LeadKart</title></svelte:head>

<DrugLicencesPanel tenantId={data.tenant.id} />
