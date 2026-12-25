<script lang="ts">
	/** What happened in a task's review: each submit, approval and return, oldest first. */
	import { DescriptionList } from '#lib/components/ui/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { taskReviewsQuery } from '../queries';
	import { reviewItems } from '../view-models';

	let { taskId }: { taskId: string } = $props();

	const reviews = taskReviewsQuery(() => taskId);
	const names = memberNamesQuery(() => (reviews.data ?? []).map((r) => r.by_membership_id));
	const items = $derived(
		reviewItems(reviews.data ?? [], (id) => attributionName(names.data ?? new Map(), id))
	);
</script>

{#if items.length > 0}
	<DescriptionList {items} />
{/if}
