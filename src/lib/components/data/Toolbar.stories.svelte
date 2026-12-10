<script context="module" lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import Toolbar from './Toolbar.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import TextField from '#lib/components/form/TextField.svelte';
	import * as Tabs from '#lib/components/ui/tabs/index.ts';
	import { Plus, Download, Filter, Search } from '#lib/icons/index.ts';

	const { Story } = defineMeta({
		title: 'Data/Toolbar',
		component: Toolbar,
		tags: ['autodocs']
	});
</script>

<Story name="Full layout (title + search + actions + tabs)">
	<div class="w-full max-w-270">
		<Toolbar>
			{#snippet title()}
				<div class="stack stack-tight">
					<h1 class="h4">Tenants</h1>
					<p class="caption text-muted-foreground">All tenants across the platform.</p>
				</div>
			{/snippet}
			{#snippet search()}
				<TextField placeholder="Search by name or GSTIN…" leadingIcon={Search} />
			{/snippet}
			{#snippet actions()}
				<Button variant="secondary">
					<Filter class="size-(--icon-xs)" />
					Filters
				</Button>
				<Button variant="secondary">
					<Download class="size-(--icon-xs)" />
					Export
				</Button>
				<Button>
					<Plus class="size-(--icon-xs)" />
					Add tenant
				</Button>
			{/snippet}
			{#snippet tabs()}
				<Tabs.Root value="all">
					<Tabs.List>
						<Tabs.Trigger value="all">All (124)</Tabs.Trigger>
						<Tabs.Trigger value="active">Active (98)</Tabs.Trigger>
						<Tabs.Trigger value="suspended">Suspended (12)</Tabs.Trigger>
						<Tabs.Trigger value="pending">Pending (14)</Tabs.Trigger>
					</Tabs.List>
				</Tabs.Root>
			{/snippet}
		</Toolbar>
	</div>
</Story>

<Story name="Title + actions only">
	<div class="w-full max-w-270">
		<Toolbar>
			{#snippet title()}
				<h1 class="h4">Products</h1>
			{/snippet}
			{#snippet actions()}
				<Button>
					<Plus class="size-(--icon-xs)" />
					Add product
				</Button>
			{/snippet}
		</Toolbar>
	</div>
</Story>

<Story name="Title only (simple page header)">
	<div class="w-full max-w-270">
		<Toolbar>
			{#snippet title()}
				<div class="stack stack-tight">
					<h1 class="h4">Settings</h1>
					<p class="caption text-muted-foreground">Manage your account preferences.</p>
				</div>
			{/snippet}
		</Toolbar>
	</div>
</Story>
