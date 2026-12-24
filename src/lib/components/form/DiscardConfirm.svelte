<script lang="ts">
	import { _ } from 'svelte-i18n';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';

	/** Unsaved input: every way out of a form surface asks first; "Keep editing" has focus. */
	let {
		surface,
		onDiscarded
	}: {
		surface: { asking: boolean; ask(): void; keepEditing(): void; discard(): void };
		onDiscarded: () => void;
	} = $props();
</script>

<ConfirmDialog
	bind:open={() => surface.asking, (v) => (v ? surface.ask() : surface.keepEditing())}
	title={$_('form.discard.title')}
	description={$_('form.discard.description')}
	cancelLabel={$_('form.discard.keep')}
	confirmLabel={$_('form.discard.confirm')}
	variant="danger"
	onConfirm={() => {
		surface.discard();
		onDiscarded();
	}}
/>
