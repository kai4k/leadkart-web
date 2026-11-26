<script lang="ts">
	/**
	 * Styleguide "Components": every primitive in `lib/components/ui` that is not a field or an overlay
	 * (those are Fields.svelte and Overlays.svelte), each in its states: default, disabled, loading, error or
	 * status where the component has them. Hover and focus are the real ones: move the pointer over a control, or
	 * Tab to it. Static demo content, no API calls; English like the rest of the styleguide.
	 */
	import {
		Accordion,
		Alert,
		Avatar,
		AvatarGroup,
		Badge,
		Breadcrumb,
		Button,
		Card,
		CopyButton,
		Progress,
		Separator,
		Skeleton,
		Slider,
		Spinner,
		Stepper,
		Tabs,
		Timeline,
		Tooltip
	} from '#lib/components/ui/index.ts';
	import { AlertTriangle, Check, FileText, Icon, Plus, Truck } from '#lib/icons/index.ts';

	const buttonVariants = ['primary', 'tonal', 'secondary', 'ghost', 'destructive', 'link'] as const;
	const buttonSizes = ['sm', 'md', 'lg'] as const;
	const badgeVariants = [
		'neutral',
		'info',
		'success',
		'warning',
		'danger',
		'brand',
		'default',
		'secondary',
		'destructive',
		'outline'
	] as const;
	const tabVariants = ['segmented', 'line'] as const;
	const progressVariants = ['primary', 'success', 'warning', 'danger'] as const;
	let slider = $state(40);
</script>

{#snippet row(title: string, note?: string)}
	<div class="stack stack-tight">
		<h3 class="h4">{title}</h3>
		{#if note}<p class="caption text-muted-foreground">{note}</p>{/if}
	</div>
{/snippet}

<!-- ═══ BUTTONS ═══════════════════════════════════════════════════════ -->
<section aria-labelledby="buttons-heading" class="stack stack-loose">
	<h2 id="buttons-heading" class="h2">Buttons</h2>

	{#each buttonVariants as variant (variant)}
		<Card.Root padding="lg">
			<Card.Header>
				<Card.Title>variant="{variant}"</Card.Title>
				<Card.Description>
					Sizes sm (h-9), md (h-11), lg (h-13). Default + disabled + loading states.
				</Card.Description>
			</Card.Header>
			<Card.Content>
				<div class="flex flex-wrap items-center gap-3">
					{#each buttonSizes as size (size)}
						<Button {variant} {size} aria-label="{variant} {size} default">
							{variant}
							{size}
						</Button>
					{/each}
					<Button {variant} disabled aria-label="{variant} disabled">disabled</Button>
					<Button {variant} loading aria-label="{variant} loading">loading</Button>
				</div>
			</Card.Content>
		</Card.Root>
	{/each}
</section>

<!-- ═══ ICON BUTTON ══════════════════════════════════════════════════ -->
<section aria-labelledby="icon-heading" class="stack stack-loose">
	<h2 id="icon-heading" class="h2">Icon buttons (44×44 — Apple HIG floor)</h2>
	<div class="flex flex-wrap items-center gap-3">
		{#each buttonVariants.filter((v) => v !== 'link') as variant (variant)}
			<Button {variant} size="icon" aria-label="{variant} icon">
				<Icon icon={Plus} size="md" />
			</Button>
		{/each}
		<Button variant="secondary" size="icon" disabled aria-label="disabled icon">
			<Icon icon={Plus} size="md" />
		</Button>
	</div>
</section>

<!-- ═══ CARDS ════════════════════════════════════════════════════════ -->
<section aria-labelledby="cards-heading" class="stack stack-loose">
	<h2 id="cards-heading" class="h2">Cards</h2>

	<div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
		<Card.Root padding="md">
			<Card.Header>
				<Card.Title>Clay</Card.Title>
				<Card.Description>surface="clay" (the default) padding="md"</Card.Description>
			</Card.Header>
			<Card.Content>
				<p class="body-sm text-muted-foreground">Standard surface for most content.</p>
			</Card.Content>
		</Card.Root>

		<Card.Root padding="md" interactive>
			<Card.Header>
				<Card.Title>Interactive</Card.Title>
				<Card.Description>Spring lift on hover · scale on press</Card.Description>
			</Card.Header>
			<Card.Content>
				<p class="body-sm text-muted-foreground">For clickable grid items + dashboard widgets.</p>
			</Card.Content>
		</Card.Root>

		<Card.Root padding="md" surface="sheet">
			<Card.Header>
				<Card.Title>Sheet</Card.Title>
				<Card.Description>surface="sheet"</Card.Description>
			</Card.Header>
			<Card.Content>
				<p class="body-sm text-muted-foreground">A working surface a table or a form sits on.</p>
			</Card.Content>
		</Card.Root>

		<Card.Root padding="md" surface="tray">
			<Card.Header>
				<Card.Title>Tray</Card.Title>
				<Card.Description>surface="tray"</Card.Description>
			</Card.Header>
			<Card.Content>
				<p class="body-sm text-muted-foreground">
					A recessed holder for a group of related things.
				</p>
			</Card.Content>
		</Card.Root>

		<Card.Root padding="md">
			<Card.Header app="orders">
				<Card.Title>Widget header</Card.Title>
				<Card.Description>An app pebble before the title (spec 7.2)</Card.Description>
			</Card.Header>
			<Card.Content>
				<p class="body-sm text-muted-foreground">
					The app colour names where the widget comes from.
				</p>
			</Card.Content>
		</Card.Root>
	</div>
</section>

<!-- ═══ ALERTS ═══════════════════════════════════════════════════════ -->
<section aria-labelledby="alerts-heading" class="stack stack-loose">
	<h2 id="alerts-heading" class="h2">Alerts</h2>
	<div class="stack stack-tight">
		<Alert variant="info" title="Info">A neutral informational message.</Alert>
		<Alert variant="success" title="Success">An action completed successfully.</Alert>
		<Alert variant="warning" title="Warning">Heads-up — the user should know.</Alert>
		<Alert variant="destructive" title="Danger">Something failed and needs attention.</Alert>
		<Alert variant="tray" tone="warning">Two batches are in quarantine.</Alert>
		<Alert variant="tray" tone="danger">Three customers are overdue.</Alert>
		<Alert variant="tray" tone="info">Prices update at midnight.</Alert>
		<Alert variant="tray" tone="neutral">Nothing needs doing.</Alert>
	</div>
</section>

<!-- ═══ BADGES, AVATARS ══════════════════════════════════════════════ -->
<section
	aria-labelledby="badges-heading"
	class="stack stack-loose rounded-xl border border-border bg-card p-6"
>
	<h2 id="badges-heading" class="h2">Badges and avatars</h2>

	{@render row('Badge', 'Every variant, then the two sizes and the counts (a count is named).')}
	<div class="flex flex-wrap items-center gap-3">
		{#each badgeVariants as variant (variant)}
			<Badge {variant}>{variant}</Badge>
		{/each}
	</div>
	<div class="flex flex-wrap items-center gap-3">
		<Badge variant="success" size="sm">small</Badge>
		<Badge variant="count" label="12 unread">12</Badge>
		<Badge variant="count-urgent" label="3 overdue">3</Badge>
	</div>

	{@render row('Avatar and AvatarGroup')}
	<div class="flex flex-wrap items-center gap-4">
		<Avatar initials="AV" size="sm" />
		<Avatar initials="RN" size="md" />
		<Avatar initials="MI" size="lg" />
		<AvatarGroup
			members={[
				{ name: 'Asha Verma' },
				{ name: 'Ravi Nair' },
				{ name: 'Meera Iyer' },
				{ name: 'Kabir Shah' }
			]}
			max={3}
		/>
	</div>
</section>

<!-- ═══ PROGRESS, LOADING ════════════════════════════════════════════ -->
<section
	aria-labelledby="progress-heading"
	class="stack stack-loose rounded-xl border border-border bg-card p-6"
>
	<h2 id="progress-heading" class="h2">Progress and loading</h2>

	{@render row('Progress', 'Each status colour, empty and full, and the labelled meter.')}
	<div class="grid gap-4 md:grid-cols-2">
		{#each progressVariants as variant (variant)}
			<Progress value={60} {variant} label="{variant} progress" />
		{/each}
		<Progress value={0} label="Empty progress" />
		<Progress value={100} label="Full progress" />
		<Progress variant="meter" value={72} label="Storage used" valueLabel="72 of 100 GB" />
	</div>

	{@render row(
		'Spinner and Skeleton',
		'Loading: the spinner alone, and the three skeleton shapes.'
	)}
	<div class="flex flex-wrap items-center gap-6">
		<Spinner />
		<Skeleton shape="line" class="h-4 w-40" />
		<Skeleton shape="rect" class="h-10 w-40" />
		<Skeleton shape="circle" class="size-10" />
	</div>

	{@render row('Separator')}
	<div class="stack stack-tight">
		<Separator />
		<div class="flex h-6 items-center gap-3">
			<span class="body-sm">One</span>
			<Separator orientation="vertical" />
			<span class="body-sm">Two</span>
		</div>
	</div>
</section>

<!-- ═══ NAVIGATION ═══════════════════════════════════════════════════ -->
<section
	aria-labelledby="navigation-heading"
	class="stack stack-loose rounded-xl border border-border bg-card p-6"
>
	<h2 id="navigation-heading" class="h2">Navigation and disclosure</h2>

	{@render row(
		'Tabs',
		'The segmented tray with its clay thumb, and the line variant; one disabled tab.'
	)}
	<div class="stack stack-tight">
		{#each tabVariants as variant (variant)}
			<Tabs.Root value="a">
				<Tabs.List {variant} aria-label="{variant} tabs">
					<Tabs.Trigger value="a">Overview</Tabs.Trigger>
					<Tabs.Trigger value="b">Activity</Tabs.Trigger>
					<Tabs.Trigger value="c" disabled>Archived</Tabs.Trigger>
				</Tabs.List>
				<Tabs.Content value="a">
					<p class="body-sm text-muted-foreground">The {variant} tab panel.</p>
				</Tabs.Content>
			</Tabs.Root>
		{/each}
	</div>

	{@render row('Breadcrumb')}
	<Breadcrumb items={[{ label: 'Home' }, { label: 'Orders' }, { label: 'Order 1042' }]} />

	{@render row('Stepper', 'Complete, current, error and pending, and an optional step.')}
	<Stepper.Root ariaLabel="Stepper states">
		<Stepper.Step index={1} label="Complete" state="complete" />
		<Stepper.Step index={2} label="Current" state="current" />
		<Stepper.Step index={3} label="Error" state="error" />
		<Stepper.Step index={4} label="Pending" state="pending" optional last />
	</Stepper.Root>

	{@render row('Accordion')}
	<Accordion.Root type="single" value="one">
		<Accordion.Item value="one">
			<Accordion.Trigger>How are invoices numbered?</Accordion.Trigger>
			<Accordion.Content>One series per company, restarting each financial year.</Accordion.Content>
		</Accordion.Item>
		<Accordion.Item value="two">
			<Accordion.Trigger>Who can edit a price list?</Accordion.Trigger>
			<Accordion.Content>Anyone holding the price-list permission.</Accordion.Content>
		</Accordion.Item>
	</Accordion.Root>

	{@render row('Timeline', 'One entry per accent: success, info, primary and warning.')}
	<Timeline.Root>
		<Timeline.Item
			icon={Check}
			iconAccent="success"
			time="2 days ago"
			datetime="2026-11-24T09:14:00+05:30"
			title="Order placed"
			description="Order 1042 created for 250 units."
		/>
		<Timeline.Item
			icon={FileText}
			iconAccent="info"
			time="2 days ago"
			datetime="2026-11-24T10:02:00+05:30"
			title="Invoice generated"
		/>
		<Timeline.Item
			icon={Truck}
			iconAccent="primary"
			time="Yesterday"
			datetime="2026-11-25T18:30:00+05:30"
			title="Shipped"
		/>
		<Timeline.Item
			icon={AlertTriangle}
			iconAccent="warning"
			time="Today"
			datetime="2026-11-26T08:00:00+05:30"
			title="Delivery delayed"
		/>
	</Timeline.Root>
</section>

<!-- ═══ CONTROLS ═════════════════════════════════════════════════════ -->
<section
	aria-labelledby="controls-heading"
	class="stack stack-loose rounded-xl border border-border bg-card p-6"
>
	<h2 id="controls-heading" class="h2">Small controls</h2>

	{@render row('Slider', 'Normal and disabled.')}
	<div class="grid gap-6 md:grid-cols-2">
		<Slider bind:value={slider} aria-label="Discount" />
		<Slider value={30} disabled aria-label="Discount (disabled)" />
	</div>

	{@render row('Tooltip', 'Focus or hover the button.')}
	<Tooltip.Provider>
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button {...props} variant="secondary">What is a batch?</Button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content>A lot of one product made together.</Tooltip.Content>
		</Tooltip.Root>
	</Tooltip.Provider>

	{@render row('CopyButton')}
	<CopyButton value="ORD-1042" label="Copy order number" />
</section>
