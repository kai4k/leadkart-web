<script lang="ts">
	/**
	 * The People app (LeadKart staff): an AppFrame of the people a search found and the person beside the list. Go
	 * has no "list everyone" route, so nothing is asked until there are two characters; the text is the page's own
	 * (a person's email or name does not belong in the URL bar; Back restores it). A search Go gave up on is
	 * said so, never read as "nobody matches". The open person is page state, never the URL (a person's identifier
	 * stays out of the address bar, CLAUDE.md rule 10). One pane on a phone: the person opens as the milk sheet.
	 */
	import { _ } from 'svelte-i18n';
	import { ListPane, ListRow, SearchInput, StatusChips } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Alert, EmptyState } from '#lib/components/ui/index.ts';
	import { Users } from '#lib/icons/index.ts';
	import { createPaneSelection, type ListSearch } from '#lib/hooks/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { limitSearchBytes } from '../api';
	import {
		approveStaffEmailChangeMutation,
		denyStaffEmailChangeMutation,
		personsList,
		staffEmailChangeList
	} from '../queries';
	import { SEARCH_MAX, searchReady } from '#lib/utils/search-text.ts';
	import { PERSON_PANE, personDisplayName } from '../view-models';
	import PersonDetail from './PersonDetail.svelte';
	import { P, session } from '#lib/features/auth/index.ts';
	import {
		EmailChangeDetail,
		EmailChangeRow,
		emailChangeRow,
		type EmailChangeRequest
	} from '#lib/features/email-change-requests/index.ts';

	let { search }: { search: ListSearch } = $props();

	// The open person is a history entry (Back closes it), never an id in the URL. The command palette opens the
	// app with `paneEntryState('person', id)`, a row picked here goes through the same selection.
	const selection = createPaneSelection(PERSON_PANE);

	// LeadKart staff's queue of email-change requests (ADR 0078): the ones no company admin can decide (an owner's, a
	// super-admin member's, a person who belongs to another company too). Shown to a caller who may change sign-ins.
	// The open request is a history entry too (a request names a person: never an id in the URL).
	const mayDecideEmails = $derived(session.can(P.platformUsersManage));
	let view = $state<'people' | 'email-changes'>('people');
	const emailView = $derived(view === 'email-changes' && mayDecideEmails);
	const requestSelection = createPaneSelection('email-change');
	const requests = staffEmailChangeList(() => emailView);
	const approveRequest = approveStaffEmailChangeMutation();
	const denyRequest = denyStaffEmailChangeMutation();
	// the request just decided: the queue drops it, the pane keeps showing how it ended
	let decided = $state<EmailChangeRequest | null>(null);
	const openRequest = $derived(
		requestSelection.id === null
			? null
			: decided?.id === requestSelection.id
				? decided
				: (requests.items.find((r) => r.id === requestSelection.id) ?? null)
	);
	const frame = $derived(emailView ? requestSelection : selection);

	const text = $derived(search.value.trim());
	const asked = $derived(searchReady(text));
	const people = personsList(() => text);
	// Go gave up on the search after its time limit: what is listed (often nothing) is not the whole answer.
	const partial = $derived(asked && people.query.data?.pages.at(-1)?.partial === true);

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

<div data-app-fit>
	<AppFrame bind:detailOpen={frame.detailOpen} detailTitle={emailView ? 'Request' : 'Person'}>
		{#snippet list()}
			{#if emailView}
				<ListPane
					list={requests}
					app="people"
					title="Email changes"
					noun="email change requests"
					testId="staff-email-changes-list"
					rowKey={(r) => r.id}
					empty={{
						title: 'Inbox zero',
						description: 'No email change is waiting on LeadKart support.'
					}}
				>
					{#snippet toolbar()}{@render views()}{/snippet}
					{#snippet row(request)}
						<EmailChangeRow
							row={emailChangeRow(request)}
							onclick={() => requestSelection.open(request.id)}
							current={request.id === requestSelection.id}
						/>
					{/snippet}
				</ListPane>
			{:else}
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
						{#if mayDecideEmails}{@render views()}{/if}
						<SearchInput
							value={search.value}
							onSearch={(q) => (search.value = limitSearchBytes(q))}
							label="Search people by email or name"
							placeholder="Search by email or name"
							maxlength={SEARCH_MAX}
						/>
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
			{/if}
		{/snippet}

		{#snippet detail()}
			{#if emailView && openRequest}
				{#key openRequest.id}
					<EmailChangeDetail
						request={openRequest}
						staffDecisions={{
							approve: approveRequest,
							deny: denyRequest,
							onDecided: (answer) => {
								decided = answer;
								// a 204: the caller can no longer read it, nothing left to show
								if (!answer) requestSelection.close();
							}
						}}
					/>
				{/key}
			{:else if !emailView && selection.id}
				{#key selection.id}<PersonDetail personId={selection.id} />{/key}
			{:else}
				<EmptyState
					icon={Users}
					title={emailView ? 'Pick a request' : 'Pick a person'}
					description={emailView
						? 'The address asked for and why open here.'
						: 'Their memberships across companies and their suspension open here.'}
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

{#snippet views()}
	<StatusChips
		label="People or email changes"
		allLabel="People"
		options={[{ value: 'email-changes', label: 'Email changes' }]}
		value={view === 'email-changes' ? 'email-changes' : null}
		onChange={(next) => (view = next === 'email-changes' ? 'email-changes' : 'people')}
	/>
{/snippet}
