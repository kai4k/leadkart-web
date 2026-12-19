<script lang="ts">
	import { TargetsApp } from '#lib/features/targets/index.ts';
	import { TARGETS_LIST } from '#lib/features/targets/list-config.ts';
	import { MemberFilterField } from '#lib/features/users/member-filter.ts';
	import { createListState } from '#lib/hooks/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	// the search text and the team stay out of the URL; Back brings them back
	const list = createListState(TARGETS_LIST);
	export const snapshot = list.snapshot;
</script>

<TargetsApp view={params.view} listState={list} memberField={MemberFilterField} />
