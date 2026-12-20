<script lang="ts">
	import { ApprovalsApp } from '#lib/features/approvals/index.ts';
	import { PERMISSION_QUEUE_LIST } from '#lib/features/permission-requests/list-config.ts';
	import { MemberFilterField } from '#lib/features/users/member-filter.ts';
	import { createListState } from '#lib/hooks/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	const requestList = createListState(PERMISSION_QUEUE_LIST);
	export const snapshot = requestList.snapshot;
</script>

<ApprovalsApp
	box={params.box}
	kind={params.kind}
	id={params.id}
	{requestList}
	memberField={MemberFilterField}
/>
