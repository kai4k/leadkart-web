<script lang="ts">
	/**
	 * TeamImport: the team's bulk import page, for a company's own Team and for LeadKart staff inside a company's scope.
	 * It makes the team kind (the roles list is its query) and mounts the import wizard, which the route fetches with the
	 * page (`users/lazy.ts`; `wizard`: a route may load another feature's lazy entry, a feature may not).
	 * Done says the imported people are inactive and links to them: the Inactive members of this import.
	 */
	import { resolve } from '$app/paths';
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import type { Component } from 'svelte';
	import type { ImportWizardProps } from '#lib/features/imports/index.ts';
	import { teamImportKind, teamImportLink } from '../import-kind.ts';
	import type { BulkImportUserRow } from '../types';

	type Props = {
		scope?: 'own' | 'operator';
		/** Fetches the import wizard (`imports/imports-screens.ts`). */
		wizard: () => Promise<{ default: Component<ImportWizardProps<BulkImportUserRow>> }>;
	};
	let { scope = 'own', wizard }: Props = $props();

	const kind = teamImportKind();
	const back = $derived(
		scope === 'operator'
			? { href: resolve('/(app)/operator/scope/members'), label: 'Members' }
			: { href: resolve('/(app)/settings/users'), label: 'Team' }
	);
</script>

{#snippet afterLinks({ importId }: { importId: string })}
	<p class="body-sm text-muted-foreground">
		Imported people stay inactive until you activate them.
	</p>
	<Button variant="secondary" class="self-start" href={teamImportLink(scope, importId)}>
		Open the team
	</Button>
{/snippet}

<LazyPage load={wizard} props={{ kind, back, afterLinks }} noun="the import" />
