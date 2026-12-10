<script lang="ts">
	/**
	 * The team import, shared by its two pages (a company's own Team, `/settings/users/import`, and LeadKart staff in a
	 * company's scope, `/operator/scope/members/import`). Composed here, in the routes, because the users feature and
	 * the import wizard do not import each other. The page (`TeamImport`, the team kind) and the wizard it mounts are
	 * each a lazy entry of the import area (`scripts/size/areas.mjs`): both are fetched together as the page opens, in one
	 * lazy step, and the page says it is loading until both are here.
	 */
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { LoadingState } from '#lib/components/feedback/index.ts';

	let { scope }: { scope?: 'own' | 'operator' } = $props();

	const importWizard = () =>
		import('#lib/features/imports/app.ts').then((m) => ({ default: m.ImportWizard }));

	// the wizard's fetch starts with the page's: the page mounts with both chunks in hand, so its own lazy wizard
	// resolves from the module cache
	const teamImportPage = () =>
		Promise.all([import('#lib/features/users/import-app.ts'), importWizard()]).then(([m]) => ({
			default: m.TeamImport
		}));
</script>

<LazyComponent load={teamImportPage} props={{ scope, wizard: importWizard }}>
	{#snippet fallback()}
		<LoadingState label="Loading the team import" />
	{/snippet}
</LazyComponent>
