<script lang="ts">
	/**
	 * The Companies app (LeadKart staff): an AppFrame of the companies and the one picked beside the list. The
	 * status chips and the search are Go's filters (`status`, `q`), and the list pages as it scrolls. The picked
	 * company is a history entry (Back closes it), never the URL (a company's identifier stays out of the address
	 * bar, CLAUDE.md rule 10). Opening a company is `createEnterScope`'s one
	 * entry, with the reason it asks for; the company's lifecycle is acted on inside that scope.
	 */
	import { ListPane, ListRow, ListToolbar, StatusChips } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { Building2, Icon, Plus, Shield } from '#lib/icons/index.ts';
	import {
		createDialogState,
		createPaneSelection,
		createUrlFilters,
		type ListSearch
	} from '#lib/hooks/index.ts';
	import { SEARCH_MAX, serverSearchText } from '#lib/utils/search-text.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { isPlatformTenant, tenantStatus } from '#lib/features/tenant/index.ts';
	import { createEnterScope } from '#lib/features/operator/scope/index.ts';
	import { EnterScopeDialog } from '#lib/features/operator/scope/operator-scope-screens.ts';
	import { ImpersonateModal } from '../../impersonation/operator-impersonation-screens.ts';
	import { COMPANY_URL_FILTERS } from '../filter-fields';
	import { companiesList } from '../queries';
	import type { TenantDto } from '../types';
	import { COMPANY_STATUSES, companyStatusOf, type CompanyStatus } from '../view-models';
	import CompanyDetail from './CompanyDetail.svelte';
	import CreateTenantDrawer from './CreateTenantDrawer.svelte';

	/** The search text lives in the page (a company's name or slug stays out of the URL bar); Back restores it. */
	let { search }: { search: ListSearch } = $props();

	const createDialog = createDialogState();
	const impersonateDialog = createDialogState<TenantDto>();
	const enter = createEnterScope();
	const filters = createUrlFilters(COMPANY_URL_FILTERS);

	const canCreate = $derived(
		session.can(P.platformTenantsCreate) && offers(session.capabilities, 'POST /v1/tenants')
	);
	const status = $derived(companyStatusOf(filters.filters.status));
	// the chips' value (the toolbar's `status` snippet shadows the name inside it)
	const statusValue = $derived(status);
	const q = $derived(serverSearchText(search.value));

	// Go filters and pages (`status`, `q` from two characters); the list shows what it answered
	const companies = companiesList(() => ({
		status: status ?? undefined,
		q
	}));
	const statusOptions = $derived(
		COMPANY_STATUSES.map((s: CompanyStatus) => ({
			value: s,
			label: tenantStatus(s).label,
			// the counts ride the list's first page (whatever the filters): one read for the screen
			count: companies.meta?.[s]
		}))
	);

	// the picked company: a history entry (Back closes it), its id never in the URL. It is read from the loaded list
	// (so it follows a lifecycle change) and, when a search or a status leaves it out, from the row it was picked on.
	// A pick may be declined (the leave guard keeps unsaved input): the company open before it is kept beside the one
	// asked for, so a declined pick never loses the open one.
	const selection = createPaneSelection('company');
	let openRow = $state.raw<TenantDto | null>(null);
	let askedRow = $state.raw<TenantDto | null>(null);
	const picked = $derived(
		companies.items.find((t) => t.id === selection.id) ??
			[askedRow, openRow].find((row) => row?.id === selection.id) ??
			null
	);
	function pick(company: TenantDto) {
		openRow = picked;
		askedRow = company;
		selection.open(company.id);
	}

	const empty = $derived(
		q || status
			? { title: 'No company matches', description: 'Try a different name, slug or status.' }
			: { title: 'No companies yet', description: 'Register the first one.' }
	);
</script>

<PageHeader title="Companies" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Company">
		{#snippet list()}
			<ListPane
				list={companies}
				app="companies"
				title="Companies"
				noun="companies"
				testId="companies-list"
				rowKey={(t) => t.id}
				{empty}
			>
				{#snippet action()}
					{#if canCreate}
						<Button size="sm" onclick={() => createDialog.show()}>
							<Icon icon={Plus} size="xs" /> Register tenant
						</Button>
					{/if}
				{/snippet}
				{#snippet toolbar()}
					<ListToolbar
						search={{
							value: search.value,
							onSearch: (q) => (search.value = q),
							label: 'Filter companies',
							placeholder: 'Filter by name, slug or legal name',
							maxlength: SEARCH_MAX
						}}
					>
						{#snippet status()}
							<StatusChips
								label="Filter companies by lifecycle status"
								options={statusOptions}
								value={statusValue}
								onChange={(v) => filters.setFilter('status', v ?? undefined)}
							/>
						{/snippet}
					</ListToolbar>
				{/snippet}
				{#snippet row(company)}
					{@const s = tenantStatus(company.status)}
					<ListRow current={company.id === selection.id} onclick={() => pick(company)}>
						{#snippet leading()}
							<Icon
								icon={isPlatformTenant(company) ? Shield : Building2}
								size="sm"
								class="text-muted-foreground"
							/>
						{/snippet}
						{#snippet title()}{company.display_name}{/snippet}
						{#snippet sub()}{company.legal_name}{/snippet}
						{#snippet amount()}
							<span class="inline-flex items-center gap-1">
								{#if isPlatformTenant(company)}<Badge variant="brand" size="sm">
										Platform
									</Badge>{/if}
								<Badge variant={s.variant} size="sm">{s.label}</Badge>
							</span>
						{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if picked}
				{#key picked.id}
					<CompanyDetail
						company={picked}
						{enter}
						onImpersonate={() => impersonateDialog.show(picked)}
					/>
				{/key}
			{:else if selection.id !== null}
				<!-- the entry names a company the loaded list lacks (a search or a status moved on): say so -->
				<EmptyState
					icon={Building2}
					title="This company is not in the list"
					description="Change the search or the status to find it."
				/>
			{:else}
				<EmptyState
					icon={Building2}
					title="Pick a company"
					description="Open it, or manage its lifecycle, from here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

<CreateTenantDrawer bind:open={createDialog.open} onOpenChange={createDialog.onOpenChange} />
<ImpersonateModal
	bind:open={impersonateDialog.open}
	tenant={impersonateDialog.target}
	onOpenChange={impersonateDialog.onOpenChange}
/>
<EnterScopeDialog entry={enter} />
