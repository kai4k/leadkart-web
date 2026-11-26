<script lang="ts">
	import { page } from '$app/state';
	import { PermissionRequestsApp } from '#lib/features/permission-requests/index.ts';
</script>

<PermissionRequestsApp box={page.params.box === 'queue' ? 'queue' : 'mine'} id={page.params.id} />
