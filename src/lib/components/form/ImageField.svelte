<script lang="ts">
	/**
	 * ImageField: a stored picture (a logo, a signature) with its upload. The value is the stored file's id: picking a
	 * PNG or JPEG uploads it at once and hands back the new id; Remove empties the id (the file is never deleted). The
	 * record holding the id is saved by its own form.
	 */
	import { _ } from 'svelte-i18n';
	import { describeError, FileTooLargeError, ValidationError } from '#lib/api/api-errors.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import FileDropZone from './FileDropZone.svelte';

	const MAX_BYTES = 1_000_000;
	const RULE = 'Choose a PNG or JPEG of at most 1 MB.';
	const REFUSALS: Record<string, string> = {
		unsupported_type: RULE,
		too_many_pixels: 'Choose a picture of at most 4096 pixels on each side.',
		invalid: 'This file could not be read as a picture. Choose another.'
	};

	type Props = {
		label: string;
		value: string;
		/** Where the stored picture is read from; null when there is none. */
		src: string | null;
		upload: (file: File) => Promise<string>;
		onchange: (id: string) => void;
		hint?: string;
		error?: string | null;
		disabled?: boolean;
	};
	let { label, value, src, upload, onchange, hint, error, disabled = false }: Props = $props();

	let uploading = $state(false);
	let refusal = $state<string | null>(null);
	// a new zone after a refused upload: the native input would not fire again for the same file
	let attempt = $state(0);
	const noun = $derived(label.toLowerCase());

	function refusalOf(cause: unknown): string {
		if (cause instanceof FileTooLargeError) return RULE;
		const code = cause instanceof ValidationError ? cause.fields.file : undefined;
		return (
			(code && REFUSALS[code]) ||
			describeError(cause, { fallback: 'Could not upload the picture. Try again.' })
		);
	}

	async function take(file: File | File[] | null) {
		if (!(file instanceof File)) return;
		refusal = null;
		uploading = true;
		try {
			onchange(await upload(file));
		} catch (cause) {
			refusal = refusalOf(cause);
			attempt += 1;
		} finally {
			uploading = false;
		}
	}
</script>

<div class="stack stack-tight">
	{#if value && src}
		<div class="cluster">
			<img
				{src}
				alt={$_('common.upload.currentImage', { values: { noun } })}
				class="border-border bg-card h-16 max-w-48 rounded-md border object-contain p-1"
			/>
			{#if !disabled}
				<Button variant="ghost" size="sm" disabled={uploading} onclick={() => onchange('')}>
					Remove {noun}
				</Button>
			{/if}
		</div>
	{/if}
	{#if disabled}
		{#if !value}<p class="body-sm text-muted-foreground">No {noun} added.</p>{/if}
	{:else}
		{#key attempt}
			<FileDropZone
				label={value ? `Replace ${noun}` : `Upload ${noun}`}
				accept="image/png,image/jpeg"
				maxSize={MAX_BYTES}
				rejectMessage={RULE}
				placeholder={uploading ? 'Uploading…' : undefined}
				disabled={uploading}
				focusOnShow={attempt > 0}
				error={refusal ?? error}
				{hint}
				bind:value={() => null, take}
			/>
		{/key}
	{/if}
</div>
