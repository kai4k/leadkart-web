<script lang="ts">
	/**
	 * One Import inbox row in the detail pane: why it was held (each reason in a sentence), the cells it holds by their
	 * workbook column, what became of it (the record it landed, or why it was dismissed) and the rows that wait for it,
	 * each a link to that row in its own app's inbox. An open row is fixed here: Edit corrects its cells, saves them and
	 * retries (the one primary action), Retry lands it as it is (its parent may have landed since), Dismiss closes it for
	 * good with a reason. What a retry answered shows at once, before the inbox row follows it (a moment later; the rows
	 * waiting for it follow too). A row Go cannot read for the caller (another kind, gone) is the 404 `QueryState` answers.
	 */
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import DetailPane, { detailSkeleton } from '#lib/components/layout/DetailPane.svelte';
	import { Alert, Button, DescriptionList, StatusPill } from '#lib/components/ui/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import { createInboxRowActions, ROW_REFUSED } from '../inbox.svelte';
	import { INBOX_PATHS, RECORD_PATHS } from '../paths';
	import { inboxRowQuery } from '../queries';
	import type { InboxRowDto } from '../schemas';
	import {
		KIND_APP,
		RESOLVED_COPY,
		ROW_STATES,
		childLabel,
		editedLine,
		kindKey,
		reasonText,
		recordName,
		retryOutcome,
		rowFacts,
		rowState
	} from '../view-models';
	import InboxRowEditSheet from './InboxRowEditSheet.svelte';

	let { id }: { id: string } = $props();

	const query = inboxRowQuery(() => id);
	const actions = createInboxRowActions();
	const editing = createDialogState();
	const dismissing = createDialogState();

	const names = memberNamesQuery(() => {
		const editor = query.data?.edited_by_membership_id;
		return editor ? [editor] : [];
	});
	const nameOf = (membershipId: string) => attributionName(names.data ?? new Map(), membershipId);

	const STATE_OPTIONS = Object.entries(ROW_STATES).map(([value, s]) => ({ value, ...s }));

	/** The rows waiting for this one, and the record it landed: links into their own app. */
	function related(row: InboxRowDto) {
		const record = row.record_id ? RECORD_PATHS[row.kind]?.(row.record_id) : undefined;
		return [
			...(record
				? [{ href: record, label: `Open ${recordName(row)}`, app: KIND_APP[row.kind] }]
				: []),
			...row.waiting_children.map((c) => ({
				href: INBOX_PATHS[KIND_APP[c.kind]](c.id),
				label: childLabel(c),
				app: KIND_APP[c.kind]
			}))
		];
	}

	const dismissRefused = {
		failed: 'The row could not be dismissed. Try again.',
		forbidden: ROW_REFUSED.forbidden,
		notFound: ROW_REFUSED.notFound,
		conflict: ROW_REFUSED.conflict
	};
</script>

<QueryState {query} noun="import row" notFound={ROW_REFUSED.notFound} skeleton={detailSkeleton}>
	{#snippet children(row)}
		{@const open = row.status === 'open'}
		<DetailPane testId="import-row-detail" footer={open ? rowActions : undefined}>
			{#snippet title()}<span data-testid="import-row-title">{recordName(row)}</span>{/snippet}
			{#snippet meta()}<p>
					{kindKey(row.kind, row.source_key)} · {formatDateTime(row.updated_at)}
				</p>
				{@const edited = editedLine(row, nameOf)}
				{#if edited}
					<p data-testid="import-row-edited">
						{edited.text} · <time datetime={edited.datetime}>{edited.when}</time>
					</p>
				{/if}{/snippet}
			{#snippet badge()}<StatusPill value={rowState(row)} options={STATE_OPTIONS} />{/snippet}

			{#if actions.failure}
				<Alert variant="tray" tone="danger" data-testid="import-row-error">{actions.failure}</Alert>
			{/if}
			{#if actions.twinId}
				<Alert variant="tray" tone="warning">
					The same row is already open in the inbox.
					<!-- lint-allow navigation-without-resolve -- INBOX_PATHS resolves it -->
					<a
						class="text-primary-text underline"
						href={INBOX_PATHS[KIND_APP[row.kind]](actions.twinId)}
					>
						Open that row
					</a>
				</Alert>
			{/if}

			{#if actions.result}
				{@const outcome = retryOutcome(actions.result)}
				<Alert
					variant="tray"
					tone={outcome.warn ? 'warning' : 'info'}
					data-testid="import-row-outcome"
				>
					{outcome.text}.
					{#if outcome.warn}
						<ul class="m-0 flex list-disc flex-col gap-1 ps-4">
							{#each actions.result.reasons as reason, i (i)}
								<li>{reasonText(reason, row.kind)}</li>
							{/each}
						</ul>
					{:else if row.waiting_children_total > 0}
						Rows waiting for it follow.
					{/if}
				</Alert>
			{/if}

			{#if open}
				<Alert variant="tray" tone="warning" title="Why it was not imported">
					<ul class="m-0 flex list-disc flex-col gap-1 ps-4" data-testid="import-row-reasons">
						{#each row.reasons as reason, i (i)}
							<li>{reasonText(reason, row.kind)}</li>
						{/each}
					</ul>
				</Alert>
			{:else if row.status === 'resolved'}
				<Alert variant="tray" tone="info">
					{row.resolved_state ? RESOLVED_COPY[row.resolved_state] : 'Imported'}.
				</Alert>
			{:else}
				<Alert variant="tray" tone="neutral" title="Dismissed">{row.dismiss_reason}</Alert>
			{/if}

			<DescriptionList items={rowFacts(row)} />

			{@const links = related(row)}
			{#if links.length > 0}
				<section class="flex flex-col gap-2" aria-labelledby="import-row-related-{row.id}">
					<h3 id="import-row-related-{row.id}" class="h6">Related</h3>
					<LinkedRecords label="Related" items={links} />
				</section>
			{/if}
		</DetailPane>

		{#snippet rowActions()}
			<Button variant="ghost" onclick={() => dismissing.show()}>Dismiss</Button>
			<span class="flex gap-2">
				<Button variant="secondary" loading={actions.retrying} onclick={() => actions.retry(row)}>
					Retry
				</Button>
				<Button onclick={() => editing.show()}>Edit</Button>
			</span>
		{/snippet}

		<InboxRowEditSheet
			bind:open={editing.open}
			onOpenChange={editing.onOpenChange}
			{row}
			onRetry={(values, typed) => actions.saveAndRetry(row, values, typed)}
			twinId={actions.twinId}
		/>
		<ReasonConfirmDialog
			bind:open={dismissing.open}
			onOpenChange={dismissing.onOpenChange}
			title="Dismiss this row"
			description="It is not imported. It stays here under Dismissed with your reason, and the rows waiting for it stay open."
			confirmLabel="Dismiss"
			variant="danger"
			reasonLabel="Why is it dismissed?"
			reasonMaxLength={300}
			messages={dismissRefused}
			onConfirm={(reason) => actions.dismiss(row, reason)}
		/>
	{/snippet}
</QueryState>
