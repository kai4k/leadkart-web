<script lang="ts">
	/**
	 * The bell: a round clay button with a count on its corner and a popover for the body. It wires no
	 * data: `count` and `urgent` come from whoever owns notifications (`NotificationBell`), and the popover is whatever
	 * `children` renders. With no `children` there is nothing to open, so the button is inert (disabled)
	 * and, with a count of 0, shows no badge. Urgent = overdue or at risk, never "more".
	 *
	 * The count is also said in a polite live region, but only when it RISES (something new arrived): never for the
	 * first value read (`ready` says the count is a real read, so the page load is silent) and never for a fall
	 * caused by the person's own reads.
	 */
	import { tick, type Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { Bell, Icon } from '#lib/icons/index.ts';
	import { Badge, Button, Popover } from '#lib/components/ui/index.ts';
	import { buttonVariants } from '#lib/components/ui/button/button.svelte';
	import { cn } from '#lib/utils/cn.ts';

	let {
		count = 0,
		urgent = false,
		ready = true,
		open = $bindable(false),
		class: className,
		children
	}: {
		count?: number;
		urgent?: boolean;
		/** `count` is a value that was read (false while it is still on its way): the first read is never announced. */
		ready?: boolean;
		/** The popover is open: bound by the host, which closes it when a notice has taken the person elsewhere. */
		open?: boolean;
		class?: string;
		children?: Snippet;
	} = $props();

	const label = $derived(
		count === 0
			? $_('shell.notifications')
			: $_(urgent ? 'shell.notificationsUrgent' : 'shell.notificationsNew', { values: { count } })
	);
	const classes = $derived(cn(buttonVariants({ variant: 'secondary', size: 'icon' }), 'relative'));

	let spoken = $state('');
	// the last count seen once ready (null: none yet), plain on purpose: it is read only here, never rendered
	let seen: number | null = null;
	$effect(() => {
		if (!ready) return;
		const rose = seen !== null && count > seen;
		seen = count;
		if (rose) void say(label);
	});
	/** Cleared first, so the same words said twice are heard twice. */
	async function say(message: string): Promise<void> {
		spoken = '';
		await tick();
		spoken = message;
	}
</script>

{#snippet face()}
	<Icon icon={Bell} size="md" />
	{#if count > 0}
		<!-- the corner count; its name is the button's, so the number is not read twice -->
		<Badge
			variant={urgent ? 'count-urgent' : 'count'}
			size="sm"
			aria-hidden="true"
			class="pointer-events-none absolute -end-1 -top-1"
		>
			{count > 99 ? '99+' : count}
		</Badge>
	{/if}
{/snippet}

<div class={cn('inline-flex', className)}>
	{#if children}
		<Popover.Root bind:open>
			<Popover.Trigger data-slot="bell" aria-label={label} class={classes}>
				{@render face()}
			</Popover.Trigger>
			<!-- the bell's body is one of the three overlay glasses (spec 6.2) -->
			<!-- kept 8 px off the viewport's edges: a box allowed to end exactly at the edge overshoots it by a fraction of a pixel in WebKit -->
			<Popover.Content
				align="end"
				collisionPadding={8}
				role="dialog"
				aria-label={$_('notifications.title')}
				class="material-glass w-(--inbox-inline) max-w-(--bits-popover-content-available-width) max-h-[min(var(--inbox-block),var(--bits-popover-content-available-height))]"
			>
				{@render children()}
			</Popover.Content>
		</Popover.Root>
		<!-- new notices, said politely when the count rises (the badge is hidden from assistive tech) -->
		<span role="status" class="sr-only">{spoken}</span>
	{:else}
		<Button
			data-slot="bell"
			variant="secondary"
			size="icon"
			aria-label={label}
			disabled
			class="relative"
		>
			{@render face()}
		</Button>
	{/if}
</div>
