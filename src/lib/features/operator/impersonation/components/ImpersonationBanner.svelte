<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Button } from '#lib/components/ui/index.ts';
	import { Eye, LogOut, Icon } from '#lib/icons/index.ts';
	import ContextBanner from '#lib/layouts/ContextBanner.svelte';
	import EntityName from '#lib/layouts/EntityName.svelte';
	import { session } from '#lib/features/auth/index.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import { refreshCapabilities } from '#lib/api/capabilities-refresh.ts';
	import { resetPending } from '#lib/api/hard-reset.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import { useRefreshOnFocus } from '#lib/hooks/use-refresh-on-focus.svelte.ts';
	import { impersonationSessionsQuery, stopImpersonationMutation } from '../queries';

	/**
	 * The session the BFF acts in, and nothing else: Go answers `capabilities.impersonation` only to an impersonation
	 * session's own token, which the BFF sends while it holds one (`src/lib/server/impersonation.ts`). It is the (app)
	 * layout's server-read data, read again on every load: never kept in the browser, and true by construction (the
	 * banner shows exactly when the calls go out as the company).
	 */
	const held = $derived(session.capabilities?.impersonation ?? null);
	// The held session's reason and expiry: the operator's list (sent with the operator's own token). Not read without one.
	const sessions = impersonationSessionsQuery(() => held !== null);
	const listed = $derived(sessions.data?.sessions ?? []);
	const shown = $derived(
		held === null ? null : (listed.find((s) => s.session_id === held.session_id) ?? null)
	);
	const more = $derived(
		held === null ? 0 : listed.filter((s) => s.session_id !== held.session_id).length
	);
	const stop = stopImpersonationMutation();
	const endError = $derived(
		stop.error ? describeError(stop.error, { fallback: $_('shell.impersonation.endFailed') }) : null
	);

	// a sleeping tab's timers stop: read the seconds left again when it wakes
	useRefreshOnFocus(() => {
		if (held) void sessions.refetch();
	});

	// At the expiry the BFF's cookie is gone: re-reading the capabilities moves the page to the operator (the context
	// changed, so the layout's commit resets the tab). Only a read: nothing is written from here.
	$effect(() => {
		if (!shown) return;
		// Go counts the seconds left, so this machine's clock being wrong does not matter
		const at = sessions.dataUpdatedAt + shown.expires_in_seconds * 1000;
		const timer = setTimeout(
			() => void refreshCapabilities(),
			Math.min(Math.max(at - Date.now() + 1000, 1000), 2 ** 31 - 1)
		);
		return () => clearTimeout(timer);
	});

	// a reset can start between the last render and this click: re-check, like Exit does;
	// the id is the one SHOWN when the user clicked
	function end(sessionId: string) {
		if (resetPending() || stop.isPending) return;
		stop.mutate(sessionId);
	}
</script>

{#if held}
	{@const sessionId = held.session_id}
	<ContextBanner tone="destructive" icon={Eye} label={$_('shell.impersonation.region')}>
		<span class="font-medium">
			{#if held.tenant_display_name}
				<EntityName
					messageKey="shell.impersonation.impersonating"
					name={held.tenant_display_name}
				/>
			{:else}
				{$_('shell.impersonation.impersonatingCompany')}
			{/if}
		</span>
		{#if shown}
			<span class="ms-2">
				{$_('shell.impersonation.details', {
					values: { reason: shown.reason, expires: formatDateTime(shown.expires_at) }
				})}
			</span>
		{/if}
		{#if more > 0}
			<span class="ms-2">{$_('shell.impersonation.more', { values: { count: more } })}</span>
		{/if}
		{#if endError}
			<span class="ms-2 font-medium" role="alert">{endError}</span>
		{:else if sessions.isError}
			<span class="ms-2">
				{$_('shell.impersonation.refreshFailed')}
				<Button variant="link" size="sm" onclick={() => void sessions.refetch()}>
					{$_('shell.impersonation.retry')}
				</Button>
			</span>
		{/if}
		{#snippet action({ stale })}
			<Button
				variant="secondary"
				size="sm"
				loading={stop.isPending}
				aria-disabled={stale ? 'true' : undefined}
				onclick={stale ? undefined : () => end(sessionId)}
			>
				<Icon icon={LogOut} size="sm" />
				{endError ? $_('shell.impersonation.endRetry') : $_('shell.impersonation.end')}
			</Button>
		{/snippet}
	</ContextBanner>
{/if}
