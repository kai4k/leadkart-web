<script lang="ts">
	import { myActivityList } from '#lib/features/audit/queries.ts';
	import { ActivityTimeline } from '#lib/features/audit/index.ts';

	const list = myActivityList();
</script>

<svelte:head><title>My Activity · LeadKart</title></svelte:head>

<div class="stack stack-relaxed">
	<header class="stack stack-tight">
		<h2 class="h4">My activity</h2>
		<p class="caption text-muted-foreground">Your recent account actions and events.</p>
	</header>

	<ActivityTimeline {list} />
</div>
