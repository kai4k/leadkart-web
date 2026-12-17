<script lang="ts" module>
	/** the locale key of the page title (the `<h1>`) for a status; the error page renders it */
	export function routeErrorTitleKey(status: number): string {
		return status === 404
			? 'errors.route.title.notFound'
			: status === 403
				? 'errors.route.title.forbidden'
				: status === 429
					? 'errors.route.title.rateLimited'
					: 'errors.route.title.generic';
	}
</script>

<script lang="ts">
	/**
	 * The body of every `+error.svelte`: status-aware copy in a destructive Alert, inside a Card, and
	 * link-buttons (an `<a>` styled as a button: never a `<button>` in an `<a>`). No illustration and
	 * no gradient: a filler carries no design intent. It renders no heading itself; the error page
	 * puts the page's one `<h1>` (a `PageHeader` inside the app shell, a heading in the auth frame)
	 * above it. The brand mark is the one decoration.
	 */
	import { _ } from 'svelte-i18n';
	import { Alert, BrandMark, Button, Card } from '#lib/components/ui/index.ts';
	import ContactSupportLink from './ContactSupportLink.svelte';

	type Props = {
		status: number;
		/**
		 * the page's error as Kit hands it (`page.error`): its `message` when the server said something specific, and
		 * a 429's wait (`retryAfterSeconds`, from Go's `Retry-After`). The whole `App.Error`, so a new field is read
		 * here, never wired through every `+error.svelte`.
		 */
		error?: App.Error | null;
		homeHref: string;
		homeLabel: string;
		/** a second action for a lost session */
		signInHref?: string;
	};
	let { status, error, homeHref, homeLabel, signInHref }: Props = $props();

	const message = $derived(error?.message);
	// the request's correlation id (the server's handleError): its first 8 characters are enough for support to find the
	// logged lines, short enough to read out over the phone
	const reference = $derived(error?.reference?.slice(0, 8));
	const retryAfterSeconds = $derived(error?.retryAfterSeconds);
	const copy = $derived(
		status === 404
			? $_('errors.route.notFound')
			: status === 403
				? $_('errors.route.forbidden')
				: status === 429
					? retryAfterSeconds === undefined
						? $_('errors.route.rateLimited')
						: $_('errors.route.rateLimitedWait', { values: { seconds: retryAfterSeconds } })
					: $_('errors.route.generic')
	);
	// a refusal to go faster is not a fault: no status number, and no loader line (it names the read that was refused)
	const rateLimited = $derived(status === 429);
</script>

<Card.Root class="mx-auto w-full max-w-xl">
	<Card.Content class="flex flex-col items-start gap-5">
		<div class="flex items-center gap-3">
			<BrandMark decorative size="sm" />
			<p class="text-muted-foreground text-sm font-medium">
				{rateLimited
					? $_('errors.route.rateLimitedStatus')
					: $_('errors.route.status', { values: { status } })}
			</p>
		</div>
		<Alert variant="destructive" title={copy} class="w-full">
			{#if message && !rateLimited}<p>{message}</p>{/if}
		</Alert>
		{#if reference}
			<p class="text-muted-foreground text-meta" data-testid="route-error-reference">
				{$_('errors.route.reference')}:
				<code class="text-foreground font-mono select-all">{reference}</code>
			</p>
		{/if}
		<!-- the way to support, the reference in its first message (nothing when no channel is configured) -->
		<p class="text-meta empty:hidden"><ContactSupportLink reference={error?.reference} /></p>
		<div class="flex flex-wrap items-center gap-3">
			<Button href={homeHref}>{homeLabel}</Button>
			{#if signInHref}
				<Button href={signInHref} variant="secondary">{$_('errors.route.signIn')}</Button>
			{/if}
		</div>
	</Card.Content>
</Card.Root>
