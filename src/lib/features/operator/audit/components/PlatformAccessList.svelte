<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Badge, EmptyState } from '#lib/components/ui/index.ts';
	import { ClipboardList } from '#lib/icons/index.ts';
	import { Combobox, DateRangePicker } from '#lib/components/form/index.ts';
	import type { DayRange } from '#lib/utils/day-range.ts';
	import { DAY_PRESETS } from '#lib/utils/period-presets.ts';
	import { IdChip, ResourceListPage, type DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import { createCompanyPicker } from '#lib/features/operator/tenants/index.ts';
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
	// the chosen company's name, kept when it was picked: the last search need not list it any more
	let tenantLabel = $state<string | undefined>(undefined);
	let range = $state<DayRange>({ start: '', end: '' });

	// a typeahead over Go's company search (RW3-1): nothing is read until a name is typed, never the whole directory
	const picker = createCompanyPicker();
	const list = platformAccessInfiniteQuery(() => accessFilters(tenant, range));

	function pickCompany(id: string) {
		tenant = id;
		tenantLabel = picker.options.find((o) => o.value === id)?.label;
	}

	// Go names the company on each row (RW3-1); one it does not know is said, never shown as its id
	const companyOf = (r: PlatformAccessDto) => r.tenant_display_name || 'Unknown company';
	// Go names the operator (C4-2); the id is the fallback, in a chip, only when no name came
	const operatorOf = (r: PlatformAccessDto) => r.operator_name || r.operator_person_id;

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
	<div class="cluster">
		<Combobox
			label="Company"
			srLabel
			placeholder="All companies"
			options={picker.options}
			value={tenant}
			selectedLabel={tenantLabel}
			onValueChange={pickCompany}
			onInput={picker.setQuery}
			loading={picker.loading}
			emptyState={picker.emptyState}
			clearable
		/>
		<DateRangePicker label="When" presets={DAY_PRESETS} bind:valueString={range} />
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
