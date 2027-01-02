<script lang="ts">
	/** The lead settings page (`/leads/settings`): when a customer is mature, custom fields. */
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionFrame from '#lib/layouts/SectionFrame.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { session } from '#lib/features/auth/index.ts';
	import { leadSectionViews, LEADS_NAV_LABEL } from '../../views';
	import { leadSettingsQuery } from '../queries';
	import SettingsForm from './SettingsForm.svelte';

	const query = leadSettingsQuery();
	const views = $derived(
		leadSectionViews(session.canAny, session.capabilities, session.inTenantContext)
	);
</script>

<svelte:head><title>Lead settings · LeadKart</title></svelte:head>
<PageHeader title="Lead settings" />
<SectionFrame title="Lead settings">
	{#snippet nav()}
		<SectionNav items={views} label={LEADS_NAV_LABEL} />
	{/snippet}
	<QueryState {query} noun="lead settings">
		{#snippet children(settings)}
			<SettingsForm current={settings} />
		{/snippet}
	</QueryState>
</SectionFrame>
