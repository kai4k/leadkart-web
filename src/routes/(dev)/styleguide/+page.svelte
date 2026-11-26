<script lang="ts">
	/**
	 * Design-system styleguide — the whole catalogue on one page: components (every primitive in its
	 * states) in Components.svelte, fields in Fields.svelte, overlays in Overlays.svelte, patterns
	 * (the composed pieces) in Patterns.svelte, and the foundations (palette × mode, colour roles, type,
	 * space, radius, materials, motion) in Foundations.svelte.
	 *
	 * Gated to a `(dev)` route group — visible at /styleguide but never linked
	 * from the user-facing nav. Used by:
	 *   - Designers reviewing visual hierarchy + token application
	 *   - Engineers verifying new variants render correctly
	 *   - axe-core a11y CI gate (proves every variant passes WCAG 2.2 AA in
	 *     isolation, not just the routes that happen to use them today)
	 *
	 * Industry canon: every mature SaaS ships either a Storybook or a
	 * dedicated styleguide route. shadcn examples site, Material 3 catalogue,
	 * Polaris (Shopify), Carbon (IBM), Primer (GitHub). Without a styleguide,
	 * variant a11y silently rots whenever a new variant ships under-tested.
	 */
	import Components from './Components.svelte';
	import Fields from './Fields.svelte';
	import Foundations from './Foundations.svelte';
	import Overlays from './Overlays.svelte';
	import Patterns from './Patterns.svelte';
</script>

<svelte:head>
	<title>Design system · LeadKart</title>
	<meta name="robots" content="noindex,nofollow" />
</svelte:head>

<main id="main-content" class="container-page stack stack-loose py-8" tabindex="-1">
	<header class="stack stack-tight">
		<h1 class="display-1">LeadKart design system</h1>
		<p class="body-lg text-muted-foreground">
			Every primitive and every pattern in its states, and the full token catalogue. This page is
			the a11y CI ground truth — if a variant fails axe-core here, it will fail in production
			wherever it's used.
		</p>
	</header>

	<!-- ═══ COMPONENTS (buttons, cards, alerts, badges, progress, navigation, small controls) ═══ -->
	<Components />

	<!-- ═══ FIELDS ═══════════════════════════════════════════════════════ -->
	<Fields />

	<!-- ═══ OVERLAYS & FEEDBACK ══════════════════════════════════════════ -->
	<Overlays />

	<!-- ═══ PATTERNS (composed pieces) ═══════════════════════════════════ -->
	<Patterns />

	<!-- ═══ FOUNDATIONS (palette x mode, roles, type, space, radius, materials, motion) ═══ -->
	<Foundations />
</main>
