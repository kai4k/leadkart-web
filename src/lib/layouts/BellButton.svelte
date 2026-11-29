<script lang="ts">
	/**
	 * The bell: a round clay button with a count on its corner and a popover for the body. It wires no
	 * data: `count` and `urgent` come from whoever owns notifications (`NotificationBell`), and the popover is whatever
	 * `children` renders. The count is also said in a polite live region. With no `children` there is nothing to open, so the button is inert (disabled)
	 * and, with a count of 0, shows no badge. Urgent = overdue or at risk, never "more".
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { Bell, Icon } from '#lib/icons/index.ts';
	import { Badge, Button, Popover } from '#lib/components/ui/index.ts';
	import { buttonVariants } from '#lib/components/ui/button/button.svelte';
	import { cn } from '#lib/utils/cn.ts';

	let {
		count = 0,
		urgent = false,
		open = $bindable(false),
		class: className,
		children
	}: {
		count?: number;
		urgent?: boolean;
		/** The popover is open: bound by the shell, so the phone's More sheet can open it too. */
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
			<Popover.Content
				align="end"
				role="dialog"
				aria-label={$_('notifications.title')}
				class="material-glass w-[min(24rem,calc(100vw-2rem))]"
			>
				{@render children()}
			</Popover.Content>
		</Popover.Root>
		<!-- the count, said politely when it changes (the badge is hidden from assistive tech) -->
		<span role="status" class="sr-only">{count > 0 ? label : ''}</span>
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
