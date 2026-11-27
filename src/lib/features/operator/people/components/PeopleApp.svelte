<script lang="ts">
	/**
	 * The People app (LeadKart staff): an AppFrame of the people a search found and the person beside the list. Go
	 * has no "list everyone" route, so nothing is asked until there are two characters; the text is the page's own
	 * (a person's email or name does not belong in the URL bar; Back restores it). A search Go gave up on is
	 * said so, never read as "nobody matches". One pane on a phone: the person opens as the milk sheet.
	 */
	import { _ } from 'svelte-i18n';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { ListPane, ListRow, SearchInput } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Alert, EmptyState } from '#lib/components/ui/index.ts';
	import { Users } from '#lib/icons/index.ts';
	import type { ListSearch } from '#lib/hooks/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { limitSearchBytes } from '../api';
	import { PERSON_SEARCH_MIN, personsList } from '../queries';
	import { personDisplayName } from '../view-models';
	import PersonDetail from './PersonDetail.svelte';

	let { id, search }: { id?: string; search: ListSearch } = $props();

	const text = $derived(search.value.trim());
	const asked = $derived(text.length >= PERSON_SEARCH_MIN);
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

	const pathOf = (personId?: string) =>
		resolve('/(app)/operator/persons/[[id=uuid]]', { id: personId });
	// not-a-guard: closing the open person returns to the list
	const closeDetail = () => void goto(pathOf());
</script>

<PageHeader title="People" />

<div data-app-fit>
	<AppFrame
		bind:detailOpen={() => id !== undefined, (open) => !open && closeDetail()}
		detailTitle="Person"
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
					<SearchInput
						value={search.value}
						onSearch={(q) => (search.value = limitSearchBytes(q))}
						label="Search people by email or name"
						placeholder="Search by email or name"
						maxlength={100}
					/>
					{#if partial && people.items.length > 0}
						<Alert variant="warning" title={$_('pages.platformUsers.searchSlow.title')}>
							{$_('pages.platformUsers.searchSlow.description')}
						</Alert>
					{/if}
				{/snippet}
				{#snippet row(person)}
					<ListRow href={pathOf(person.id)} current={person.id === id}>
						{#snippet title()}{personDisplayName(person)}{/snippet}
						{#snippet sub()}{person.email}{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key id}<PersonDetail personId={id} />{/key}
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
