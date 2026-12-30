<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { BankAccountsPanel } from '#lib/features/company-settings/company-settings-screens.ts';
	import { getShellContext } from '#lib/layouts/shell-context.svelte.ts';

	// what this page tells the top bar: its crumb. Adding sits in the panel's own header, so no primary action here.
	const shell = getShellContext();
	$effect(() => {
		shell.setCrumbs([{ label: $_('pages.tenant.tabs.bankAccounts') }]);
	});
</script>

<svelte:head><title>Bank accounts · Tenant Settings · LeadKart</title></svelte:head>

<BankAccountsPanel />
