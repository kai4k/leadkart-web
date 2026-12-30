<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { CompanySettingsPanel } from '#lib/features/company-settings/company-settings-screens.ts';
	import { getShellContext } from '#lib/layouts/shell-context.svelte.ts';

	// what this page tells the top bar: its crumb. Save sits in the form's own footer, so no primary action.
	const shell = getShellContext();
	$effect(() => {
		shell.setCrumbs([{ label: $_('pages.tenant.tabs.rules') }]);
	});
</script>

<svelte:head><title>Business rules · Tenant Settings · LeadKart</title></svelte:head>

<CompanySettingsPanel />
