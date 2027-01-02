<script lang="ts">
	/** One member's documents: download for the member and employment managers; managers add and archive. */
	import { QueryState, ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { FormDialog, Select, TextField } from '#lib/components/form/index.ts';
	import FileDropZone from '#lib/components/form/FileDropZone.svelte';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { Icon, Plus } from '#lib/icons/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import {
		addDocumentMutation,
		archiveDocumentMutation,
		documentsQuery,
		downloadDocumentMutation
	} from '../queries';
	import {
		FILE_TYPES,
		KIND_LABEL,
		MAX_FILE_BYTES,
		uploadSchema,
		type EmployeeDocument
	} from '../schemas';

	/** `member`: the membership id. */
	let { member }: { member: string } = $props();

	const manages = $derived(session.can(P.identityUsersEmploymentManage));
	const mayDownload = $derived(
		offers(session.capabilities, 'POST /v1/users/{userId}/documents/{documentId}/export')
	);
	let archived = $state(false);
	let adding = $state(false);
	let archiving = $state<EmployeeDocument | null>(null);
	const list = documentsQuery(
		() => member,
		() => archived
	);
	const add = addDocumentMutation();
	const archive = archiveDocumentMutation();
	const download = downloadDocumentMutation();
	useResetOnChange(() => adding, add);
	const options = Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }));
</script>

<section aria-labelledby="documents-heading" class="flex flex-col gap-2">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h3 id="documents-heading" class="h6">Documents</h3>
		<span class="flex gap-2">
			<Button
				variant="ghost"
				size="sm"
				aria-pressed={archived}
				onclick={() => (archived = !archived)}
			>
				{archived ? 'Show current' : 'Show archived'}
			</Button>
			{#if manages}
				<Button variant="ghost" size="sm" onclick={() => (adding = true)}>
					<Icon icon={Plus} size="xs" /> Add document
				</Button>
			{/if}
		</span>
	</div>

	{#if download.error}
		<Alert variant="tray" tone="danger">
			{describeError(download.error, { fallback: 'That document could not be downloaded.' })}
		</Alert>
	{/if}

	<QueryState query={list} noun="documents">
		{#snippet children(data)}
			<ul class="flex flex-col gap-2">
				{#each data.items as doc (doc.id)}
					<li class="flex flex-wrap items-center justify-between gap-2">
						<span class="min-w-0">
							<span class="block break-words">{doc.title}</span>
							<span class="caption text-muted-foreground block">
								{KIND_LABEL[doc.kind]} · {formatDate(doc.uploaded_at)} · {doc.uploaded_by.name}
								{#if doc.archive_reason}· Archived: {doc.archive_reason}{/if}
							</span>
						</span>
						<span class="flex gap-2">
							{#if mayDownload}
								<Button
									variant="secondary"
									size="sm"
									aria-label="Download {doc.title}"
									onclick={() => download.mutate({ member, doc })}
								>
									Download
								</Button>
							{/if}
							{#if manages && !doc.archived_at}
								<Button
									variant="ghost"
									size="sm"
									aria-label="Archive {doc.title}"
									onclick={() => (archiving = doc)}
								>
									Archive
								</Button>
							{/if}
						</span>
					</li>
				{:else}
					<li class="caption text-muted-foreground">
						{archived ? 'No archived documents.' : 'No documents yet.'}
					</li>
				{/each}
			</ul>
			{#if data.has_more}
				<Alert variant="tray" tone="info">
					Only the newest {data.items.length} documents are listed: there are more.
				</Alert>
			{/if}
		{/snippet}
	</QueryState>
</section>

<FormDialog
	open={adding}
	onOpenChange={(o) => (adding = o)}
	title="Add document"
	submitLabel="Upload"
	schema={uploadSchema}
	initial={() => ({ kind: 'id_proof' as const, title: '', file: null as unknown as File })}
	onSubmit={async (form) => {
		await add.mutateAsync({ member, form });
	}}
	formId="employee-document-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<Select
			label="Kind"
			name="kind"
			bind:value={() => form.values.kind, (v) => (form.values.kind = v as typeof form.values.kind)}
			{options}
			error={form.errors.kind}
		/>
		<TextField
			label="Title"
			name="title"
			maxlength={200}
			bind:value={() => form.values.title ?? '', (v) => (form.values.title = v ?? '')}
			error={form.errors.title}
		/>
		<FileDropZone
			label="File"
			accept={FILE_TYPES}
			maxSize={MAX_FILE_BYTES}
			hint="PDF, PNG or JPEG, up to 5 MB"
			bind:value={() => form.values.file ?? null, (v) => (form.values.file = v as File)}
			error={form.errors.file}
			required
		/>
	{/snippet}
</FormDialog>

<ReasonConfirmDialog
	open={archiving !== null}
	onOpenChange={(o) => {
		if (!o) archiving = null;
	}}
	title="Archive this document?"
	description="It stays on record under Show archived."
	confirmLabel="Archive"
	variant="warning"
	reasonLabel="Why?"
	messages={{
		failed: 'That could not be saved. Try again.',
		forbidden: 'You cannot archive this document.',
		notFound: 'This document is no longer available.',
		conflict: 'This document has changed.'
	}}
	onConfirm={async (reason) => {
		if (archiving) await archive.mutateAsync({ member, id: archiving.id, reason: reason ?? '' });
	}}
/>
