<script lang="ts">
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';

	let {
		open = $bindable(true),
		confirmText,
		askReason = true,
		reasonMaxBytes,
		onConfirm,
		onOpenChange
	}: {
		open?: boolean;
		confirmText?: string;
		askReason?: boolean;
		reasonMaxBytes?: number;
		onConfirm: (reason: string) => Promise<void>;
		onOpenChange: (open: boolean) => void;
	} = $props();
</script>

<ReasonConfirmDialog
	bind:open
	{onOpenChange}
	title="Suspend acme"
	confirmLabel="Suspend"
	{confirmText}
	{askReason}
	{reasonMaxBytes}
	messages={{
		failed: 'Could not suspend this tenant. Please try again.',
		forbidden: "You don't have permission to suspend this tenant.",
		notFound: 'This tenant is no longer available.',
		conflict: 'This tenant is already suspended.'
	}}
	{onConfirm}
/>
