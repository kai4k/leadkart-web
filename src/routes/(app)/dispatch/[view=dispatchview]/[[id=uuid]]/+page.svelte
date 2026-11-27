<script lang="ts">
	import { page } from '$app/state';
	import { DispatchApp, type DispatchView } from '#lib/features/dispatch/index.ts';
</script>

<!-- the route matcher admits only the view names -->
<DispatchApp view={page.params.view as DispatchView} id={page.params.id} />
