<script lang="ts">
	import { PermissionRequestsApp } from '#lib/features/permission-requests/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<PermissionRequestsApp box={params.box} id={params.id} />
