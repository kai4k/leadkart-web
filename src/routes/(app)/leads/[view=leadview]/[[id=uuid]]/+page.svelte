<script lang="ts">
	import { page } from '$app/state';
	import { LeadsApp } from '#lib/features/leads/index.ts';
	import type { LeadView } from '#lib/features/leads/view-models.ts';
</script>

<LeadsApp view={page.params.view as LeadView} id={page.params.id} />
