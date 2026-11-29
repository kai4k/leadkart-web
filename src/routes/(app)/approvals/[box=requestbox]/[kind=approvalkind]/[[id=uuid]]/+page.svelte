<script lang="ts">
	import { ApprovalsApp } from '#lib/features/permission-requests/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<ApprovalsApp box={params.box} kind={params.kind} id={params.id} />
