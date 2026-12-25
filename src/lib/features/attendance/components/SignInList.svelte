<script lang="ts">
	/** Sign-ins, newest first: the caller's own, or one member's on one day. */
	import PagedList from '#lib/components/data/PagedList.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { Clock } from '#lib/icons/index.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import { signInList } from '../queries';

	let { member, date }: { member?: string; date?: string } = $props();

	const list = signInList(
		() => member,
		() => date
	);
</script>

<PagedList
	{list}
	noun="sign-ins"
	testId="sign-ins"
	rowKey={(s) => s.signed_in_at}
	empty={{
		icon: Clock,
		title: 'No sign-ins',
		description: date ? 'No sign-in was recorded that day.' : 'Your sign-ins show here.'
	}}
>
	{#snippet row(s)}
		<ListRow>
			{#snippet title()}{formatDateTime(s.signed_in_at)}{/snippet}
		</ListRow>
	{/snippet}
</PagedList>
