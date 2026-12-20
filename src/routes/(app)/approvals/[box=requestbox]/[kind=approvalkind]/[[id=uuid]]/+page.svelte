<script lang="ts">
	import { ApprovalsApp } from '#lib/features/approvals/index.ts';
	import { PERMISSION_REQUESTS_LIST } from '#lib/features/permission-requests/index.ts';
	import { MemberFilterField } from '#lib/features/users/member-filter.ts';
	import { createListState } from '#lib/hooks/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	const requestList = createListState(PERMISSION_REQUESTS_LIST, () => params.box);
	export const snapshot = requestList.snapshot;
</script>

<ApprovalsApp
	box={params.box}
	kind={params.kind}
	id={params.id}
	{requestList}
	memberField={MemberFilterField}
/>
