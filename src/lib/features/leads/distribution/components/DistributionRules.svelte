<script lang="ts">
	/**
	 * Who a new lead goes to (2.11). With `crm.distribution_rules.manage` the rules are edited; with only
	 * `crm.leads.assign` they are read.
	 */
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionFrame from '#lib/layouts/SectionFrame.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { P, session } from '#lib/features/auth/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { leadSectionViews, LEADS_NAV_LABEL } from '../../views';
	import { distributionQuery } from '../queries';
	import { namedMembers } from '../view-models';
	import RulesForm from './RulesForm.svelte';
	import RulesSummary from './RulesSummary.svelte';

	const query = distributionQuery();
	const names = memberNamesQuery(() => (query.data ? namedMembers(query.data) : []));
	const nameOf = (id: string) => attributionName(names.data ?? new Map(), id);
	const canEdit = $derived(session.can(P.crmDistributionRulesManage));
	const views = $derived(
		leadSectionViews(session.canAny, session.capabilities, session.inTenantContext)
	);
</script>

<PageHeader
	title="Distribution rules"
	description="Who a new lead goes to. Rules are tried from the top; the first that fits takes the lead."
/>
<SectionFrame title="Distribution rules">
	{#snippet nav()}
		<SectionNav items={views} label={LEADS_NAV_LABEL} />
	{/snippet}
	<QueryState {query} noun="distribution rules">
		{#snippet children(rules)}
			{#if canEdit}
				<RulesForm current={rules} {nameOf} />
			{:else}
				<RulesSummary current={rules} {nameOf} />
			{/if}
		{/snippet}
	</QueryState>
</SectionFrame>
