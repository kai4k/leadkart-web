<script lang="ts">
	import { Button, Command } from '#lib/components/ui/index.ts';
	import { resolve } from '$app/paths';
	import { Building2, User, Icon } from '#lib/icons/index.ts';
	import { omniSearchQuery } from '#lib/features/search/queries.ts';
	import { createEnterScope, EnterScopeDialog, PERSON_PANE } from '#lib/features/operator/index.ts';
	import { gotoPaneEntry } from '#lib/hooks/index.ts';
	import { searchReady } from '#lib/utils/search-text.ts';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { visibleNav } from '#lib/config/nav.ts';
	import { NAV_ICONS } from '#lib/config/nav-icons.ts';
	import type { SearchPersonHit, SearchTenantHit } from '#lib/features/search/schemas.ts';
	import { pageEntries, type PageEntry } from '#lib/features/search/view-models.ts';
	import { RECORD_PERMISSIONS } from '#lib/features/search/record-openers.ts';
	import RecordResults from './RecordResults.svelte';

	/**
	 * CommandPalette — Cmd/Ctrl+K palette (Linear / Vercel canon) for every
	 * signed-in user. Its "Pages" group is the nav config (`config/nav.ts`)
	 * filtered by what the caller may see — the same list as the dock.
	 * Operators who hold platform.users.view OR platform.tenants.view also get
	 * the `/v1/search` tenants / people groups (pg_trgm fanout); for everyone
	 * else that endpoint is never called. A company user who may read any record gets
	 * the record search (`RecordResults`, `/v1/search/records`).
	 *
	 * Keyboard:
	 *   Cmd/Ctrl+K  → toggle open
	 *   Esc         → close (bits-ui default)
	 *
	 * The directory hits come from the server, so the list is not filtered client-side
	 * (`shouldFilter={false}`); the Pages group is filtered here by label.
	 *   Arrow keys  → navigate hits (native focus traversal of <a>s)
	 *   Enter       → activate focused hit (native anchor activation)
	 */

	type Props = { open: boolean; onOpenChange: (open: boolean) => void };
	let { open = $bindable(false), onOpenChange }: Props = $props();

	let q = $state('');
	const canSearchDirectory = $derived(
		session.canAny(P.platformTenantsView, P.platformUsersView) &&
			offers(session.capabilities, 'GET /v1/search')
	);
	const canSearchRecords = $derived(
		session.capabilities?.is_platform === false && session.canAny(...RECORD_PERMISSIONS)
	);
	// '' keeps the omni-search query disabled (it needs 2+ characters).
	const query = omniSearchQuery(() => (canSearchDirectory ? q : ''));

	// an entry whose label another shares also says its app (`pageEntries`); a search matches either
	const pages = $derived(
		pageEntries(
			visibleNav(session.capabilities, session.inTenantContext).flatMap((s) => s.items)
		).filter((i) => matches(i, q.trim().toLowerCase()))
	);
	const matches = (i: PageEntry, text: string) =>
		i.label.toLowerCase().includes(text) || (i.app?.toLowerCase().includes(text) ?? false);

	const persons = $derived<SearchPersonHit[]>(query.data?.persons ?? []);
	const tenants = $derived<SearchTenantHit[]>(query.data?.tenants ?? []);
	const hasHits = $derived(persons.length + tenants.length > 0);

	$effect(() => {
		// Reset query when the palette closes
		if (!open) q = '';
	});

	// The one entry (same as the tenants-list row click): unsaved input asked about, the reason dialog (ADR 0076 P3),
	// then cookie, cache, layout reload, navigate. Once it has started the palette closes and the entry (outside it)
	// takes over.
	const enter = createEnterScope();
	function enterTenantScope(tenant: SearchTenantHit) {
		if (enter.start(tenant)) onOpenChange(false);
	}

	// A person opens in the People app as HISTORY STATE, never as an id in the URL (rule 10); unsaved input is asked
	// about first, and declining leaves the palette and the page as they are (`gotoPaneEntry`).
	async function openPerson(person: SearchPersonHit) {
		await gotoPaneEntry(resolve('/(app)/operator/persons'), PERSON_PANE, person.id, () =>
			onOpenChange(false)
		);
	}
</script>

<Command.Dialog
	bind:open
	{onOpenChange}
	shouldFilter={false}
	title="Search"
	description={canSearchDirectory
		? 'Search pages, tenants and people'
		: canSearchRecords
			? 'Search pages and records'
			: 'Search pages'}
	class="sm:max-w-[36rem]"
>
	<Command.Input
		bind:value={q}
		placeholder={canSearchDirectory
			? 'Search pages, tenants, people…'
			: canSearchRecords
				? 'Search pages and records…'
				: 'Search pages…'}
		autocomplete="off"
		aria-label="Search"
	/>
	<Command.List class="max-h-[clamp(12.5rem,60vh,80vh)]">
		{#if pages.length > 0}
			<Command.Group heading="Pages">
				{#each pages as item (item.href)}
					{@const PageIcon = NAV_ICONS[item.key]}
					<Command.LinkItem href={item.href} onSelect={() => onOpenChange(false)}>
						<Icon icon={PageIcon} size="sm" class="text-muted-foreground" />
						<span class="truncate font-medium">{item.label}</span>
						{#if item.app}
							<span class="caption text-muted-foreground ms-auto shrink-0">{item.app}</span>
						{/if}
					</Command.LinkItem>
				{/each}
			</Command.Group>
		{/if}
		{#if (canSearchDirectory || canSearchRecords) && !searchReady(q)}
			<p class="caption text-muted-foreground p-4">Type at least 2 characters.</p>
		{/if}
		{#if canSearchRecords}
			<RecordResults {q} onSelect={() => onOpenChange(false)} />
		{:else if canSearchDirectory && searchReady(q)}
			{#if query.isPending}
				<p class="caption text-muted-foreground p-4">Searching…</p>
			{:else if query.isError}
				<!-- a search that did not run found nothing out: saying "No matches" would be an answer nobody gave -->
				<div class="stack stack-tight p-4" role="alert">
					<p class="caption text-foreground">
						The search could not be completed, so tenants and people are not shown.
					</p>
					<div>
						<Button variant="secondary" size="sm" onclick={() => void query.refetch()}>
							Try again
						</Button>
					</div>
				</div>
			{:else if !hasHits}
				<Command.Empty>No matches.</Command.Empty>
			{:else}
				{#if query.data?.tenants_has_more || query.data?.persons_has_more}
					<p class="caption text-muted-foreground p-4">
						More matched than are listed: type more to narrow.
					</p>
				{/if}
				{#if tenants.length > 0}
					<Command.Group heading="Tenants">
						{#each tenants as t (t.id)}
							<Command.Item value={`tenant:${t.id}`} onSelect={() => enterTenantScope(t)}>
								<Icon icon={Building2} size="sm" class="text-muted-foreground" />
								<span class="flex min-w-0 flex-1 flex-col">
									<span class="truncate font-medium">{t.display_name}</span>
									<span class="caption text-muted-foreground truncate">
										{t.slug} · {t.legal_name}
									</span>
								</span>
							</Command.Item>
						{/each}
					</Command.Group>
				{/if}
				{#if persons.length > 0}
					<Command.Group heading="People">
						{#each persons as p (p.id)}
							<Command.Item value={`person:${p.id}`} onSelect={() => openPerson(p)}>
								<Icon icon={User} size="sm" class="text-muted-foreground" />
								<span class="flex min-w-0 flex-1 flex-col">
									<span class="truncate font-medium">{p.first_name} {p.last_name}</span>
									<span class="caption text-muted-foreground truncate">{p.email}</span>
								</span>
							</Command.Item>
						{/each}
					</Command.Group>
				{/if}
			{/if}
		{:else if !canSearchDirectory && pages.length === 0}
			<Command.Empty>No matches.</Command.Empty>
		{/if}
	</Command.List>
</Command.Dialog>

{#if canSearchDirectory}
	<!-- only an operator with a directory to search can enter a company: nobody else mounts the dialog -->
	<EnterScopeDialog entry={enter} />
{/if}
