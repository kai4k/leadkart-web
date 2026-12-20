<script lang="ts">
	import { ApprovalsApp } from '#lib/features/approvals/index.ts';
	import { MemberFilterField } from '#lib/features/users/member-filter.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<ApprovalsApp box={params.box} kind={params.kind} id={params.id} memberField={MemberFilterField} />
