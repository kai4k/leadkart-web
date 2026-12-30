<script lang="ts">
	/**
	 * Share one document: the links made before, and a new one only on the press of "Create link" (each link is an
	 * audited row that is never deleted). The link's address is answered once, so only the link just made can be copied.
	 */
	import { page } from '$app/state';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { loadReasonConfirmDialog } from '#lib/components/feedback/lazy.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Button, CopyButton, Sheet } from '#lib/components/ui/index.ts';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { waMeLink } from '#lib/utils/whatsapp.ts';
	import { createShareLinkMutation, revokeShareLinkMutation } from '../mutations';
	import { shareLinksQuery } from '../queries';
	import type { DocumentRef } from '../types';
	import { shareLinkView, shareMessage } from '../view-models';
	import ShareLinksList from './ShareLinksList.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		source: DocumentRef;
		title: string;
		number: string;
		companyName?: string;
		recipientPhone?: string | null;
	};

	let { open, onOpenChange, source, title, number, companyName, recipientPhone }: Props = $props();

	const DAYS = ['1', '7', '30'];
	const links = shareLinksQuery(
		() => source,
		() => open
	);
	const create = createShareLinkMutation(() => source);
	const revoke = revokeShareLinkMutation(() => source);

	let days = $state('7');
	let revoking = $state<string | null>(null);

	const made = $derived(create.data && 'path' in create.data ? create.data : null);
	const url = $derived(made ? new URL(made.path, page.url.origin).href : '');
	const views = $derived((links.data?.items ?? []).map((link) => shareLinkView(link, new Date())));

	function change(next: boolean): void {
		if (!next) create.reset();
		onOpenChange(next);
	}
</script>

<Sheet.Root {open} onOpenChange={change}>
	<Sheet.Content size="md">
		<Sheet.Header class="border-border border-b pe-14">
			<Sheet.Title>Share {title} {number}</Sheet.Title>
			<Sheet.Description>
				Anyone with the link can see and print the document until it expires.
			</Sheet.Description>
		</Sheet.Header>
		<Sheet.Body>
			<div class="stack">
				<div class="cluster">
					<ToggleGroup.Root
						type="single"
						aria-label="Days the link works"
						value={days}
						onValueChange={(next: string) => (days = next || days)}
					>
						{#each DAYS as option (option)}
							<ToggleGroup.Item value={option} class="px-3">
								{option === '1' ? '1 day' : `${option} days`}
							</ToggleGroup.Item>
						{/each}
					</ToggleGroup.Root>
					<Button
						variant="primary"
						size="sm"
						loading={create.isPending}
						onclick={() => create.mutate(Number(days))}
					>
						Create link
					</Button>
				</div>

				{#if made}
					<div class="stack" data-testid="new-share-link">
						<p class="text-body">
							Link ready. It is shown only now. Expires {formatDate(made.expires_at)}.
						</p>
						<div class="cluster">
							<CopyButton value={url} label="Copy link" copiedLabel="Link copied" showLabel />
							<Button
								variant="secondary"
								size="sm"
								href={waMeLink(shareMessage({ title, number, companyName, url }), recipientPhone)}
								target="_blank"
								rel="noopener noreferrer"
							>
								WhatsApp
							</Button>
						</div>
					</div>
				{:else if create.data}
					<p class="text-body">
						This link was already made and its address is shown only once. Create another.
					</p>
				{/if}

				<h3 class="text-title">Earlier links</h3>
				<QueryState query={links} noun="share links">
					{#snippet children(data)}
						<ShareLinksList
							links={views}
							hasMore={data.has_more}
							onRevoke={(id) => (revoking = id)}
						/>
					{/snippet}
				</QueryState>
			</div>
		</Sheet.Body>
	</Sheet.Content>
</Sheet.Root>

<LazyComponent
	load={loadReasonConfirmDialog}
	when={revoking !== null}
	onerror={() => (revoking = null)}
	props={{
		open: revoking !== null,
		onOpenChange: (next: boolean) => {
			if (!next) revoking = null;
		},
		title: 'Revoke this link?',
		description: 'Nobody can open the document with it afterwards.',
		confirmLabel: 'Revoke link',
		reasonLabel: 'Reason',
		messages: {
			failed: "Couldn't revoke the link. Try again.",
			forbidden: 'You cannot revoke links of this document.',
			notFound: 'This link is no longer there.',
			conflict: 'This link was already revoked.'
		},
		onConfirm: async (reason: string) => {
			if (revoking) await revoke.mutateAsync({ linkId: revoking, reason });
		}
	}}
/>
