<script lang="ts">
	/** "Download the template": the one link every import's upload step offers (a kind's sheet, the leads workbook). */
	import { Button } from '#lib/components/ui/index.ts';

	let { file }: { file: string } = $props();
</script>

<Button variant="link" size="sm" class="self-start" href={file} download>
	Download the template
</Button>
