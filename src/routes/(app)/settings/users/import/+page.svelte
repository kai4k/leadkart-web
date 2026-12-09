<script lang="ts">
	import { TeamImport } from '#lib/features/users/import-app.ts';

	// the wizard is fetched as the page opens
	const wizard = () =>
		import('#lib/features/imports/app.ts').then((m) => ({ default: m.ImportWizard }));
</script>

<svelte:head><title>Import team · LeadKart</title></svelte:head>

<TeamImport {wizard} />
