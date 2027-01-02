<script lang="ts">
	/**
	 * The People app (LeadKart staff): an AppFrame of the people a search found and the person beside the list. Go
	 * has no "list everyone" route, so nothing is asked until there are two characters; the text is the page's own
	 * (a person's email or name does not belong in the URL bar; Back restores it). A search Go gave up on is
	 * said so, never read as "nobody matches". The open person is page state, never the URL (a person's identifier
	 * stays out of the address bar, CLAUDE.md rule 10). One pane on a phone: the person opens as the milk sheet.
	 * LeadKart staff's queue of email-change requests is this app's other view (`StaffEmailChanges`, its own route).
	 */
	import { _ } from 'svelte-i18n';
	import { ListPane, ListRow, ListToolbar } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Alert, EmptyState } from '#lib/components/ui/index.ts';
	import { Users } from '#lib/icons/index.ts';
	import { createPaneSelection, type ListSearch } from '#lib/hooks/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { limitSearchBytes } from '../api';
	import { personsList } from '../queries';
	import { SEARCH_MAX, searchReady } from '#lib/utils/search-text.ts';
	import { PERSON_PANE, personDisplayName } from '../view-models';
	import PersonDetail from './PersonDetail.svelte';
	import { session } from '#lib/features/auth/index.ts';
	import { appViews } from '#lib/config/nav.ts';
	import SectionNav from '#lib/layouts/SectionNav.svelte';

	let { search }: { search: ListSearch } = $props();

	// The open person is a history entry (Back closes it), never an id in the URL. The command palette opens the
	// app with `paneEntryState('person', id)`, a row picked here goes through the same selection.
	const selection = createPaneSelection(PERSON_PANE);

	// the app's views (the queue of email-change requests is offered by its own nav entry's access rule); one view
	// needs no nav
	const views = $derived(appViews('people', session.capabilities));

	const text = $derived(search.value.trim());
	const asked = $derived(searchReady(text));
	const people = personsList(() => text);
	// Go gave up on the search after its time limit: what is listed (often nothing) is not the whole answer.
	const partial = $derived(asked && people.query.data?.pages.at(-1)?.partial === true);
	const cut = $derived(asked && people.query.data?.pages.at(-1)?.meta?.cut === true);

	const empty = $derived(
		!asked
			? {
					title: 'Search for a person',
					description: 'Type at least 2 characters of an email address or a name.'
				}
			: partial
				? {
						title: $_('pages.platformUsers.searchSlow.title'),
						description: $_('pages.platformUsers.searchSlow.description')
					}
				: { title: `No one matches '${text}'`, description: 'Try a different email or name.' }
	);
</script>

<PageHeader title="People" />

{#snippet navPane()}<SectionNav items={views} label="People views" />{/snippet}

<div data-app-fit>
	<AppFrame
		bind:detailOpen={selection.detailOpen}
		detailTitle="Person"
		nav={views.length > 1 ? navPane : undefined}
	>
		{#snippet list()}
			<ListPane
				list={people}
				app="people"
				title="People"
				noun="people"
				testId="people-list"
				rowKey={(p) => p.id}
				{empty}
			>
				{#snippet toolbar()}
					<ListToolbar
						search={{
							value: search.value,
							onSearch: (q) => (search.value = limitSearchBytes(q)),
							label: 'Search people by email or name',
							placeholder: 'Search by email or name',
							maxlength: SEARCH_MAX
						}}
					/>
					{#if cut}
						<Alert variant="info">
							{$_('pages.platformUsers.searchCut', { values: { count: people.items.length } })}
						</Alert>
					{/if}
					{#if partial && people.items.length > 0}
						<Alert variant="warning" title={$_('pages.platformUsers.searchSlow.title')}>
							{$_('pages.platformUsers.searchSlow.description')}
						</Alert>
					{/if}
				{/snippet}
				{#snippet row(person)}
					<ListRow onclick={() => selection.open(person.id)} current={person.id === selection.id}>
						{#snippet title()}{personDisplayName(person)}{/snippet}
						{#snippet sub()}{person.email}{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if selection.id}
				{#key selection.id}<PersonDetail personId={selection.id} />{/key}
			{:else}
				<EmptyState
					icon={Users}
					title="Pick a person"
					description="Their memberships across companies and their suspension open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>
