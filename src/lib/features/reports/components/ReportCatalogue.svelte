<script lang="ts">
	/** The Reports app's first page: a card per report the caller may open, grouped. */
	import { _ } from 'svelte-i18n';
	import { Card } from '#lib/components/ui/index.ts';
	import { NAV_ICONS } from '#lib/config/nav-icons.ts';
	import { canSee, NAV_ROUTES, type Caps, type NavRouteKey } from '#lib/config/nav.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';

	let { caps, inTenantContext }: { caps: Caps; inTenantContext: boolean } = $props();

	const GROUPS = [
		{
			title: 'reports.groups.sales',
			cards: [
				{ route: 'reportsSalesRegister', about: 'reports.about.reportsSalesRegister' },
				{ route: 'reportsDayBook', about: 'reports.about.reportsDayBook' },
				{ route: 'reportsSalesLines', about: 'reports.about.reportsSalesLines' },
				{ route: 'reportsSalesBatches', about: 'reports.about.reportsSalesBatches' },
				{ route: 'reportsScheduledDrugSales', about: 'reports.about.reportsScheduledDrugSales' },
				{ route: 'reportsCollections', about: 'reports.about.reportsCollections' },
				{ route: 'reportsReceivableAgeings', about: 'reports.about.reportsReceivableAgeings' },
				{ route: 'reportsDiscountsWriteOffs', about: 'reports.about.reportsDiscountsWriteOffs' },
				{ route: 'reportsChequeBounces', about: 'reports.about.reportsChequeBounces' }
			]
		},
		{
			title: 'reports.groups.gst',
			cards: [
				{ route: 'reportsGstr1', about: 'reports.about.reportsGstr1' },
				{ route: 'reportsGstr3b', about: 'reports.about.reportsGstr3b' }
			]
		},
		{
			title: 'reports.groups.purchase',
			cards: [
				{ route: 'reportsPurchaseRegister', about: 'reports.about.reportsPurchaseRegister' },
				{ route: 'reportsPurchaseLines', about: 'reports.about.reportsPurchaseLines' },
				{ route: 'reportsItcSummary', about: 'reports.about.reportsItcSummary' },
				{ route: 'reportsMsmeOutstandings', about: 'reports.about.reportsMsmeOutstandings' }
			]
		},
		{
			title: 'reports.groups.stock',
			cards: [
				{ route: 'reportsStockSummaries', about: 'reports.about.reportsStockSummaries' },
				{ route: 'reportsStockPositions', about: 'reports.about.reportsStockPositions' },
				{ route: 'reportsNearExpiries', about: 'reports.about.reportsNearExpiries' }
			]
		},
		{
			title: 'reports.groups.dispatch',
			cards: [
				{ route: 'reportsDispatchRegisters', about: 'reports.about.reportsDispatchRegisters' }
			]
		},
		{
			title: 'reports.groups.crm',
			cards: [
				{ route: 'reportsFunnels', about: 'reports.about.reportsFunnels' },
				{ route: 'reportsLostReasons', about: 'reports.about.reportsLostReasons' },
				{ route: 'reportsLeadAgeings', about: 'reports.about.reportsLeadAgeings' },
				{ route: 'reportsHourlyCalls', about: 'reports.about.reportsHourlyCalls' }
			]
		},
		{
			title: 'reports.groups.team',
			cards: [
				{ route: 'reportsTargets', about: 'reports.about.reportsTargets' },
				{ route: 'reportsPerformance', about: 'reports.about.reportsPerformance' },
				{ route: 'reportsLeaderboard', about: 'reports.about.reportsLeaderboard' },
				{ route: 'reportsGrowth', about: 'reports.about.reportsGrowth' }
			]
		}
	] as const satisfies readonly { title: string; cards: { route: NavRouteKey; about: string }[] }[];

	const groups = $derived(
		GROUPS.map((g) => ({
			title: g.title,
			cards: g.cards.filter((c) => canSee(caps, NAV_ROUTES[c.route], inTenantContext))
		})).filter((g) => g.cards.length > 0)
	);
</script>

<PageHeader title={$_('nav.items.reportsCatalogue')} />
{#each groups as group (group.title)}
	<section class="stack stack-tight" aria-labelledby={group.title}>
		<h2 id={group.title} class="h6">{$_(group.title)}</h2>
		<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each group.cards as { route, about } (route)}
				{@const Icon = NAV_ICONS[route]}
				<li>
					<!-- eslint-disable svelte/no-navigation-without-resolve -- nav.ts hrefs are resolved paths -->
					<a href={NAV_ROUTES[route].href} class="block h-full">
						<Card.Root padding="md" class="h-full">
							<Card.Header>
								<Icon aria-hidden="true" class="text-muted-foreground size-5" />
								<Card.Title>{$_(`nav.items.${route}`)}</Card.Title>
								<Card.Description>{$_(about)}</Card.Description>
							</Card.Header>
						</Card.Root>
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</li>
			{/each}
		</ul>
	</section>
{/each}
