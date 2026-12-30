<script lang="ts" module>
	import { AuthError, isTransientError, NotFoundError } from '#lib/api/api-errors.ts';

	/** The slice of a TanStack query result `QueryState` reads. The caller creates the query. */
	export interface QueryLike<T> {
		isPending: boolean;
		isError: boolean;
		error: unknown;
		data: T | undefined;
		/** A fetch is running (TanStack's `isFetching`): a retry after a failure shows its progress on Try again. */
		isFetching?: boolean;
		refetch?: () => unknown;
	}

	/**
	 * Whether the query's data is on screen: it has arrived, and no failure stands over it that means it may be gone
	 * (a refetch that failed may pass, network, timeout, 5xx, 429, and keeps it; a 403 or 404 does not). A caller that
	 * holds an action on the data (Check rows on a list) reads this, so the gate and the screen agree.
	 */
	export function showsData(query: QueryLike<unknown>): boolean {
		return (
			!query.isPending &&
			query.data !== undefined &&
			(!query.isError || isTransientError(query.error))
		);
	}
</script>

<script lang="ts" generics="T">
	import { _ } from 'svelte-i18n';
	import { tick, type Snippet } from 'svelte';
	import { Alert, Button, EmptyState } from '#lib/components/ui/index.ts';
	import LoadingState from './LoadingState.svelte';
	import { Inbox } from '#lib/icons/index.ts';
	import { getListErrorMessage } from '#lib/api/error-messages.ts';

	type Props = {
		query: QueryLike<T>;
		/** What is being loaded, as it reads in a sentence: "member", "sessions", "this request". */
		noun: string;
		/** Body of the 404 alert; the shared "no longer available" line when omitted. */
		notFound?: string;
		/** True when `data` has nothing to show; renders `empty` (or the default empty state). */
		isEmpty?: (data: T) => boolean;
		children: Snippet<[T]>;
		/** Placeholder while pending; the default is two skeleton bars. */
		skeleton?: Snippet;
		empty?: Snippet;
	};

	let { query, noun, notFound, isEmpty, children, skeleton, empty }: Props = $props();

	// 404 and 403 are answers, not failures: nothing to retry.
	const missing = $derived(query.error instanceof NotFoundError);
	const forbidden = $derived(query.error instanceof AuthError && query.error.status === 403);
	const title = $derived(
		missing
			? $_('common.query.notFound')
			: forbidden
				? $_('common.query.noAccess')
				: $_('common.query.couldntLoad', { values: { noun } })
	);
	const message = $derived(getListErrorMessage(query.error, noun, notFound));
	// A failed refetch keeps the data on screen only when the failure may pass (`showsData`): a 403 / 404 / other answer
	// means the record may be gone or the access lost, not the old data.
	const shown = $derived(showsData(query));
	const canRetry = $derived(!missing && !forbidden && query.refetch !== undefined);

	// A Try again that worked removes the alert, and the button focus was on with it: focus would fall to <body>. It
	// moves to the content that took the alert's place instead (made programmatically focusable), unless the person has
	// moved it elsewhere meanwhile. `marker` (hidden) is where this component's output starts.
	let marker: HTMLElement | null = null;
	const mark = (el: HTMLElement) => {
		marker = el;
		return () => {
			marker = null;
		};
	};
	let retried = false;
	function retry(): void {
		retried = true;
		query.refetch?.();
	}
	$effect(() => {
		// a retry that failed again is over: a later background success is not its answer
		if (query.isError && !query.isFetching) retried = false;
		if (query.isError || query.isFetching || query.isPending || !shown) return;
		if (!retried) return;
		retried = false;
		void tick().then(() => {
			const active = document.activeElement;
			if (active && active !== document.body) return;
			const content = marker?.nextElementSibling;
			if (!(content instanceof HTMLElement)) return;
			if (!content.hasAttribute('tabindex')) content.setAttribute('tabindex', '-1');
			content.focus();
		});
	});
</script>

{#snippet failure(heading: string)}
	<Alert variant={missing || forbidden ? 'warning' : 'destructive'} title={heading}>
		<div class="stack stack-tight">
			<p>{message}</p>
			{#if canRetry}
				<div>
					<!-- a retry keeps the error up until it answers: the button shows it is running, and keeps its focus -->
					<Button
						variant="ghost"
						size="sm"
						loading={query.isFetching ?? false}
						focusableWhileLoading
						onclick={retry}
					>
						{$_('common.query.tryAgain')}
					</Button>
				</div>
			{/if}
		</div>
	</Alert>
{/snippet}

<span hidden {@attach mark}></span>
{#if query.isPending}
	<LoadingState label={$_('common.query.loadingNoun', { values: { noun } })} children={skeleton} />
{:else if !shown || query.data === undefined}
	{#if query.isError}
		{@render failure(title)}
	{/if}
{:else}
	<!-- A failed refetch that may pass keeps the data on screen (still the last good answer) with a notice. -->
	{#if query.isError}
		{@render failure($_('common.query.couldntRefresh', { values: { noun } }))}
	{/if}
	{#if isEmpty?.(query.data)}
		{#if empty}
			{@render empty()}
		{:else}
			<!-- English only (L46): `noun` is an English word here. When a second locale is enabled it must become a locale key (callers pass a key, this resolves it), or the sentence cannot be built. -->
			<EmptyState icon={Inbox} title={$_('common.query.noneYet', { values: { noun } })} />
		{/if}
	{:else}
		{@render children(query.data)}
	{/if}
{/if}
