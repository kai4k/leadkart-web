<script lang="ts">
	import { Button, type ButtonVariant } from '#lib/components/ui/button/index.ts';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';

	/** The button of a one-press action that cannot be undone: it asks first. */
	type Props = {
		label: string;
		/** What happens, and that it cannot be undone. */
		description: string;
		onConfirm: () => void;
		/** as the question is asked: keep what the answer is about */
		onOpen?: () => void;
		variant?: ButtonVariant;
		loading?: boolean;
	};
	let { label, description, onConfirm, onOpen, variant, loading = false }: Props = $props();

	let open = $state(false);
</script>

<Button
	{variant}
	{loading}
	onclick={() => {
		onOpen?.();
		open = true;
	}}
>
	{label}
</Button>
<ConfirmDialog
	bind:open
	title="{label}?"
	{description}
	confirmLabel={label}
	variant="warning"
	onConfirm={() => {
		open = false;
		onConfirm();
	}}
/>
