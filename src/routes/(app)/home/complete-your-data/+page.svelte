<script lang="ts">
	import { CompletenessPage } from '#lib/features/completeness/completeness-screens.ts';

	/**
	 * /home/complete-your-data: what the company's records miss after an import, and what that blocks. Guarded by its
	 * entry in the nav config (`homeCompleteness`: Go's `home.data_completeness.view`), through the Home layout's guard.
	 */
</script>

<svelte:head>
	<title>Complete your data · LeadKart</title>
</svelte:head>

<CompletenessPage />
