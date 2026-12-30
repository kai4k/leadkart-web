<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { DocumentSettingsPanel } from '#lib/features/company-settings/company-settings-screens.ts';
	import { getShellContext } from '#lib/layouts/shell-context.svelte.ts';

	// Save sits in the form's own footer, so this page adds only its crumb.
	const shell = getShellContext();
	$effect(() => {
		shell.setCrumbs([{ label: $_('pages.tenant.tabs.documents') }]);
	});
</script>

<svelte:head><title>Documents · Tenant Settings · LeadKart</title></svelte:head>

<DocumentSettingsPanel />
