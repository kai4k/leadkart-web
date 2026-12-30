<script lang="ts">
	/** Every call logged in the company (`/leads/calls`): a row opens its lead. */
	import type { Component } from 'svelte';
	import { resolve } from '$app/paths';
	import { ListPane, ListRow, ListToolbar } from '#lib/components/data/index.ts';
	import type { FilterBarField, MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import { nameMemberFilters } from '#lib/features/users/index.ts';
	import { createListState } from '#lib/hooks/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import { CALLS_LIST, companyCallParams } from '../company-call-list';
	import { takeHomeMembers } from '../home-members.svelte';
	import { companyCallsList } from '../queries';
	import type { CompanyCall } from '../schemas';
	import { CALL_OUTCOME_LABEL } from '../view-models';
	import { LEADS_NAV_LABEL, leadSectionViews } from '../views';

	/** the field the member filter is picked with (`MemberFilterField`, handed in by the page) */
	let { memberField }: { memberField: Component<MemberFieldProps> } = $props();

	const listState = createListState(CALLS_LIST);
	// the member typeahead needs `crm.leads.assign`, as on the leads list
	const memberOffered = $derived(session.canAny(...ACTION.leadAssign));
	nameMemberFilters(() => (memberOffered ? listState.page : undefined));
	// the calls filter takes one member
	takeHomeMembers((ids) => {
		if (!memberOffered || !listState.page || ids.length !== 1) return false;
		listState.page.setMany({ logged_by: ids[0] });
		return true;
	});
	const fields = $derived<FilterBarField[]>(
		memberOffered
			? [
					...CALLS_LIST.fields,
					{
						key: 'logged_by',
						label: 'Logged by',
						type: 'member',
						member: { component: memberField, multiple: false }
					}
				]
			: CALLS_LIST.fields
	);

	const calls = companyCallsList(() =>
		companyCallParams(
			listState.filters.filters,
			listState.page?.values ?? {},
			listState.sort.value,
			businessDay(new Date())
		)
	);
	const views = $derived(
		leadSectionViews(session.canAny, session.capabilities, session.inTenantContext)
	);
	const filtered = $derived(
		listState.filters.hasActive || Boolean(listState.page?.values.logged_by)
	);
	let filtersOpen = $state(false);
</script>

<svelte:head><title>Calls · LeadKart</title></svelte:head>
<PageHeader title="Leads" />

<div data-app-fit>
	<AppFrame detailTitle="Call">
		{#snippet nav()}<SectionNav items={views} label={LEADS_NAV_LABEL} />{/snippet}

		{#snippet list()}
			<ListPane
				list={calls}
				app="leads"
				title="Calls"
				noun="calls"
				testId="calls-list"
				rowKey={(c: CompanyCall) => c.id}
				empty={{
					title: 'No calls in this period',
					description: 'This month is shown until you pick other dates.',
					clear: filtered ? listState.clear : undefined
				}}
			>
				{#snippet toolbar()}
					<ListToolbar
						{fields}
						urlFilters={listState.filters}
						pageFilters={listState.page}
						sort={listState.sort}
						bind:filtersOpen
					/>
				{/snippet}
				{#snippet row(c: CompanyCall)}
					<ListRow
						href={c.lead_name ? resolve('/(app)/leads/[id=uuid]', { id: c.lead_id }) : undefined}
						wrap="all"
					>
						{#snippet title()}{c.lead_name || 'A lead you cannot open'}{/snippet}
						{#snippet sub()}{formatDateTime(c.logged_at)} · {c.logged_by_name}{c.notes
								? ` · ${c.notes}`
								: ''}{/snippet}
						{#snippet amount()}{CALL_OUTCOME_LABEL[c.outcome as keyof typeof CALL_OUTCOME_LABEL] ??
								c.outcome}{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}
	</AppFrame>
</div>
