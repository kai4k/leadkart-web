<script lang="ts">
	/**
	 * The one dialog that asks "why" before a step that cannot be taken back (cancel an order, close it short): the shared
	 * `ReasonConfirmDialog` with the Purchase wording for each way the call can fail.
	 */
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		title: string;
		description: string;
		confirmLabel: string;
		onConfirm: (reason: string) => Promise<void>;
		/** What a 409 says, when one code is the likely one. */
		conflict?: string;
	};
	let {
		open = $bindable(false),
		onOpenChange,
		title,
		description,
		confirmLabel,
		onConfirm,
		conflict = "This record has already moved on, so this step isn't possible now."
	}: Props = $props();
</script>

<ReasonConfirmDialog
	bind:open
	{onOpenChange}
	{title}
	{description}
	variant="danger"
	{confirmLabel}
	reasonLabel="Reason (required, audited)"
	reasonMaxLength={500}
	messages={{
		failed: 'This could not be done. Try again.',
		forbidden: "You don't have permission to do this.",
		notFound: "This record isn't in your view any more.",
		conflict
	}}
	{onConfirm}
/>
