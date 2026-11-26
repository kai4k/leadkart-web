<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Badge, EmptyState } from '#lib/components/ui/index.ts';
	import { ClipboardList } from '#lib/icons/index.ts';
	import { DateRangePicker, Select, type SelectOption } from '#lib/components/form/index.ts';
	import type { DayRange } from '#lib/utils/day-range.ts';
	import { IdChip, ResourceListPage, type DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import { tenantsListQuery } from '#lib/features/operator/tenants/index.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import { platformAccessInfiniteQuery } from '../queries';
	import { accessFilters, accessKind, accessOutcome, routeSummary } from '../view-models';
	import type { PlatformAccessDto } from '../schemas';

	/**
	 * PlatformAccessList: what LeadKart staff did inside companies (ADR 0076 P4), newest first, with the
	 * reason each gave on entry. The company and date filters ask Go (the trail is long). There is no kind filter:
	 * Go has none, and one over the loaded pages would say "nothing matches" while a later page does.
	 */
	let tenant = $state('');
	let range = $state<DayRange>({ start: '', end: '' });

	const tenants = tenantsListQuery();
	const list = platformAccessInfiniteQuery(() => accessFilters(tenant, range));

	const tenantName = $derived(
		new Map((tenants.data?.tenants ?? []).map((t) => [t.id, t.display_name]))
	);
	const tenantOptions = $derived<SelectOption[]>(
		(tenants.data?.tenants ?? []).map((t) => ({ value: t.id, label: t.display_name }))
	);

	const columns: DataTableColumn<PlatformAccessDto>[] = [
		{
			id: 'when',
			header: 'When',
			accessor: (r) => formatDateTime(r.occurred_at),
			primary: true
		},
		{
			id: 'tenant',
			header: 'Company',
			accessor: (r) => tenantName.get(r.tenant_id) ?? r.tenant_id,
			cell: tenantCell
		},
		{
			id: 'operator',
			header: 'Operator',
			accessor: (r) => r.operator_person_id,
			cell: operatorCell
		},
		{ id: 'reason', header: 'Reason', accessor: (r) => r.reason, class: 'max-w-xl truncate' },
		{ id: 'kind', header: 'Kind', accessor: (r) => r.kind, cell: kindCell, hideBelow: 'md' },
		{
			id: 'route',
			header: 'Request',
			accessor: (r) => `${r.method} ${routeSummary(r.route)}`,
			class: 'font-mono text-xs',
			hideBelow: 'lg'
		},
		{ id: 'status', header: 'Answer', accessor: (r) => r.status, cell: statusCell, hideBelow: 'md' }
	];
</script>

{#snippet tenantCell(row: PlatformAccessDto)}
	{tenantName.get(row.tenant_id) ?? row.tenant_id}
{/snippet}

{#snippet operatorCell(row: PlatformAccessDto)}
	<IdChip value={row.operator_person_id} label="operator ID" />
{/snippet}

{#snippet kindCell(row: PlatformAccessDto)}
	{@const k = accessKind(row.kind)}
	<Badge variant={k.variant} size="sm">{k.label}</Badge>
{/snippet}

{#snippet statusCell(row: PlatformAccessDto)}
	{@const o = accessOutcome(row.status)}
	<Badge variant={o.variant} size="sm">{o.label}</Badge>
{/snippet}

{#snippet empty()}
	<EmptyState
		icon={ClipboardList}
		title={tenant || range.start || range.end ? 'Nothing matches' : 'No platform access yet'}
		description={tenant || range.start || range.end
			? 'Try another company or dates.'
			: 'Every entry into a company by LeadKart staff appears here.'}
	/>
{/snippet}

{#snippet chips()}
	<div class="cluster">
		<Select
			label="Company"
			srLabel
			placeholder="All companies"
			options={tenantOptions}
			bind:value={tenant}
		/>
		<DateRangePicker label="When" bind:valueString={range} />
	</div>
{/snippet}

<ResourceListPage
	title={$_('pages.platformAudit.title')}
	subtitle={$_('pages.platformAudit.description')}
	{chips}
>
	<DataTable
		{columns}
		data={list.items}
		getRowId={(r) => r.id}
		noun="platform access entries"
		caption="Platform access"
		{empty}
		pagination={{ mode: 'cursor', list }}
	/>
</ResourceListPage>
