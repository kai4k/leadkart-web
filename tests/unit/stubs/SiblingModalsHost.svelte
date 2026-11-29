<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.ts';
	import * as Sheet from '#lib/components/ui/sheet/index.ts';

	let {
		sheetOpen = $bindable(false),
		dialogOpen = $bindable(false)
	}: { sheetOpen?: boolean; dialogOpen?: boolean } = $props();
</script>

<!-- a page-level dialog (the reason to enter a company) mounted closed with the page, BEFORE the detail sheet it is
     later opened from: the sheet opens first, then the dialog -->
<Dialog.Root bind:open={dialogOpen}>
	<Dialog.Content title="Second" showCloseButton={false}>
		<p>Second panel</p>
	</Dialog.Content>
</Dialog.Root>

<Sheet.Root bind:open={sheetOpen}>
	<Sheet.Content title="First" showCloseButton={false}>
		<Sheet.Body><p>First panel</p></Sheet.Body>
	</Sheet.Content>
</Sheet.Root>
