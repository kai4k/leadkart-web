<script lang="ts">
	/** Every file of contacts uploaded, newest first, with the file's counts and approval beside the list. */
	import { resolve } from '$app/paths';
	import { ListPane, ListRow, ListToolbar } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, EmptyState } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { createListSort, createPaneSelection, listQuery } from '#lib/hooks/index.ts';
	import { Upload } from '#lib/icons/index.ts';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { SUPPLY_UPLOADS_SORT } from '../list-config';
	import { uploadsList } from '../queries';
	import { toUploadRow } from '../view-models';
	import { SUPPLY_NAV_LABEL, supplySectionViews } from '../views';
	import SupplyActions from './SupplyActions.svelte';
	import UploadDetail from './UploadDetail.svelte';

	let { id }: { id?: string } = $props();

	const sort = createListSort(SUPPLY_UPLOADS_SORT);
	const uploads = uploadsList(() => sort.value);
	const views = $derived(supplySectionViews(session.canAny));

	let filtersOpen = $state(false);
	const listPath = resolve('/(app)/supply/[view=supplyview]/[[id=uuid]]', { view: 'uploads' });
	const openPath = (uploadId: string) =>
		`${resolve('/(app)/supply/[view=supplyview]/[[id=uuid]]', { view: 'uploads', id: uploadId })}${listQuery()}`;
	const selection = createPaneSelection('upload', {
		id: () => id,
		path: (uploadId) => (uploadId ? openPath(uploadId) : `${listPath}${listQuery()}`)
	});
</script>

<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Upload">
	{#snippet nav()}<SectionNav items={views} label={SUPPLY_NAV_LABEL} />{/snippet}

	{#snippet list()}
		<ListPane
			list={uploads}
			app="supply"
			title="Uploads"
			noun="uploads"
			testId="uploads-list"
			rowKey={(u) => u.id}
			empty={{
				title: 'No uploads yet',
				description: 'Upload a file of contacts to add many at once.'
			}}
		>
			{#snippet action()}<SupplyActions />{/snippet}
			{#snippet toolbar()}
				<ListToolbar {sort} bind:filtersOpen />
			{/snippet}
			{#snippet row(upload)}
				{@const r = toUploadRow(upload)}
				<ListRow href={openPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
					{#snippet title()}{r.name}{/snippet}
					{#snippet sub()}{r.sub}{/snippet}
					{#snippet amount()}{r.uploaded}{/snippet}
					{#snippet trailing()}<Badge variant={r.tone}>{r.label}</Badge>{/snippet}
				</ListRow>
			{/snippet}
		</ListPane>
	{/snippet}

	{#snippet detail()}
		{#if id}
			{#key id}<UploadDetail {id} />{/key}
		{:else}
			<EmptyState
				icon={Upload}
				title="Pick an upload"
				description="Its contacts' counts and approval open here."
			/>
		{/if}
	{/snippet}
</AppFrame>
