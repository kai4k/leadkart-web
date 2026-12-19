<script lang="ts">
	/** Contacts from a file, on the shared import wizard. */
	import { resolve } from '$app/paths';
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import type { ImportWizardProps } from '#lib/features/imports/index.ts';
	import type { Component } from 'svelte';
	import { contactsImportKind, type ContactsFileRow } from '../import-kind';

	let {
		wizard
	}: {
		wizard: () => Promise<{ default: Component<ImportWizardProps<ContactsFileRow>> }>;
	} = $props();

	const kind = contactsImportKind();
	const back = {
		href: resolve('/(app)/supply/[view=supplyview]/[[id=uuid]]', { view: 'queue' }),
		label: 'Queue'
	};
</script>

{#snippet afterLinks({ importId }: { importId: string })}
	<p class="body-sm text-muted-foreground">
		These contacts wait in the queue until each is verified or the upload is approved.
	</p>
	<Button
		variant="secondary"
		href={resolve('/(app)/supply/[view=supplyview]/[[id=uuid]]', { view: 'uploads', id: importId })}
	>
		Open the upload
	</Button>
{/snippet}

<LazyPage load={wizard} props={{ kind, back, afterLinks }} noun="the import" />
