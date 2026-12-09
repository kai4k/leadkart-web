<script lang="ts">
	import { TeamImport } from '#lib/features/users/import-app.ts';

	// the wizard is fetched as the page opens; the BFF sends every call of the import inside this company's scope
	const wizard = () =>
		import('#lib/features/imports/app.ts').then((m) => ({ default: m.ImportWizard }));
</script>

<!-- the company's name heads the page (the tenant-context banner); the tab names the task -->
<svelte:head><title>Import team · LeadKart</title></svelte:head>

<TeamImport scope="operator" {wizard} />
