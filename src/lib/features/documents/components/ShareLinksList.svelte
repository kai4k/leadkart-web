<script lang="ts">
	/** The links made for one document, newest first as Go lists them. A link is never deleted, only revoked. */
	import { Badge, Button } from '#lib/components/ui/index.ts';
	import type { ShareLinkView } from '../view-models';

	let {
		links,
		hasMore,
		onRevoke
	}: { links: ShareLinkView[]; hasMore: boolean; onRevoke: (id: string) => void } = $props();
</script>

{#if links.length === 0}
	<p class="text-body text-muted-foreground">No link has been made for this document.</p>
{:else}
	<ul class="stack" aria-label="Share links">
		{#each links as link (link.id)}
			<li class="cluster border-border justify-between border-b pb-2">
				<div>
					<p class="text-body">
						{link.expiresLabel}
						<Badge variant={link.state === 'active' ? 'success' : 'neutral'} size="sm">
							{link.stateLabel}
						</Badge>
					</p>
					<p class="text-caption text-muted-foreground">{link.createdBy}</p>
					{#if link.revokedNote}
						<p class="text-caption text-muted-foreground">{link.revokedNote}</p>
					{/if}
				</div>
				{#if link.state === 'active'}
					<Button variant="secondary" size="sm" onclick={() => onRevoke(link.id)}>Revoke</Button>
				{/if}
			</li>
		{/each}
	</ul>
	{#if hasMore}
		<p class="text-caption text-muted-foreground">Older links exist beyond these.</p>
	{/if}
{/if}
