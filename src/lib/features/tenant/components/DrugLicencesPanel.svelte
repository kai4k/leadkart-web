<script lang="ts">
	/**
	 * The company's drug licences: number, forms, validity and state, the soonest to end first. A licence is never
	 * deleted, only deactivated. Writing needs `identity.tenants.update`.
	 */
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import { ListToolbar, StatusChips, type DataTableColumn } from '#lib/components/data/index.ts';
	import RowActionsMenu from '#lib/components/data/RowActionsMenu.svelte';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { Icon, Plus, ScrollText } from '#lib/icons/index.ts';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { setDrugLicenceActiveMutation } from '../mutations';
	import { drugLicencesQuery } from '../queries';
	import {
		DRUG_LICENCE_STATUS_OPTIONS,
		drugLicenceRows,
		type DrugLicenceRow
	} from '../view-models-drug-licences';
	import DrugLicenceSheet from './DrugLicenceSheet.svelte';

	let { tenantId }: { tenantId: string } = $props();

	const licences = drugLicencesQuery(() => tenantId);
	const toggle = setDrugLicenceActiveMutation(() => tenantId);
	const canManage = $derived(session.can(P.identityTenantsUpdate));
	const sheet = createDialogState<DrugLicenceRow>();
	let adding = $state(false);
	let search = $state('');
	let picked = $state<string | null>(null);

	const rows = $derived(drugLicenceRows(licences.data?.items ?? []));
	const shown = $derived(
		rows.filter(
			(r) =>
				(picked === null || r.state === picked) &&
				r.number.toLowerCase().includes(search.trim().toLowerCase())
		)
	);

	const columns: DataTableColumn<DrugLicenceRow>[] = [
		{ id: 'number', header: 'Licence number', accessor: (r) => r.number, primary: true },
		{ id: 'forms', header: 'Forms', accessor: (r) => r.forms },
		{ id: 'validity', header: 'Valid', accessor: (r) => r.validity },
		{ id: 'status', header: 'Status', cell: statusCell }
	];
</script>

{#snippet statusCell(r: DrugLicenceRow)}
	<Badge variant={r.status.variant} size="sm">{r.status.label}</Badge>
{/snippet}

{#snippet actions(r: DrugLicenceRow)}
	<RowActionsMenu
		label={r.number}
		actions={[
			{ id: 'edit', label: 'Edit', onSelect: () => sheet.show(r) },
			{
				id: 'toggle',
				label: r.licence.active ? 'Deactivate' : 'Activate',
				disabled: toggle.isPending,
				onSelect: () => toggle.mutate({ id: r.id, active: !r.licence.active })
			}
		]}
	/>
{/snippet}

{#snippet empty()}
	<EmptyState
		icon={ScrollText}
		title={rows.length === 0 ? 'No drug licence yet' : 'No licence matches'}
		description={rows.length === 0
			? "Add the company's drug licences. Invoices need one that is valid today."
			: 'Change the search or the status.'}
	/>
{/snippet}

<section class="stack" data-testid="drug-licences">
	<div class="cluster cluster-spread">
		<h2 class="text-title">Drug licences</h2>
		{#if canManage}
			<Button variant="primary" size="sm" onclick={() => (adding = true)}>
				<Icon icon={Plus} size="xs" /> Add licence
			</Button>
		{/if}
	</div>
	<ListToolbar
		search={{
			value: search,
			onSearch: (q) => (search = q),
			label: 'Search drug licences',
			placeholder: 'Search by number',
			maxlength: SEARCH_MAX
		}}
	>
		{#snippet status()}
			<StatusChips
				label="Filter licences by status"
				options={DRUG_LICENCE_STATUS_OPTIONS}
				value={picked}
				onChange={(v) => (picked = v)}
			/>
		{/snippet}
	</ListToolbar>
	<DataTable
		{columns}
		data={shown}
		getRowId={(r) => r.id}
		query={licences}
		noun="drug licences"
		caption="Drug licences"
		rowActions={canManage ? actions : undefined}
		{empty}
	/>
</section>

<DrugLicenceSheet
	{tenantId}
	open={adding || sheet.open}
	onOpenChange={(o) => {
		if (o) return;
		adding = false;
		sheet.onOpenChange(false);
	}}
	licence={adding ? null : (sheet.target?.licence ?? null)}
/>
