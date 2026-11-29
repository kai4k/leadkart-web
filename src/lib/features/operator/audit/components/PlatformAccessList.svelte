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
	// a company the directory does not list is said, never shown as its id
	const companyOf = (r: PlatformAccessDto) => tenantName.get(r.tenant_id) ?? 'Unknown company';
	// Go names the operator (C4-2); the id is the fallback, in a chip, only when no name came
	const operatorOf = (r: PlatformAccessDto) => r.operator_name || r.operator_person_id;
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
			accessor: companyOf,
			cell: tenantCell
		},
		{
			id: 'operator',
			header: 'Operator',
			accessor: operatorOf,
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
	{companyOf(row)}
{/snippet}

{#snippet operatorCell(row: PlatformAccessDto)}
	{#if row.operator_name}
		{row.operator_name}
	{:else}
		<IdChip value={row.operator_person_id} label="operator ID" />
	{/if}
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
	{#if tenants.data?.truncated}
		<p class="text-muted-foreground text-meta" role="status">
			Some companies could not be named: the list of companies was cut short.
		</p>
	{/if}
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
