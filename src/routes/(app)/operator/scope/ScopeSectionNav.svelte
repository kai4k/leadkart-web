<script lang="ts">
	/**
	 * The company scope tree's sections (profile, members, roles, activity, settings): the nav config's "Tenant
	 * context" section, filtered by the operator's own platform.* permissions (the same entries the dock lists in
	 * tenant context). Every section draws it as its sheet's nav pane: `ScopeSection` for the plain sections, the
	 * Team and Roles apps' own `nav` for the list-and-detail ones.
	 */
	import { _ } from 'svelte-i18n';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { session } from '#lib/features/auth/index.ts';
	import { visibleNav } from '#lib/config/nav.ts';
	import { NAV_ICONS } from '#lib/config/nav-icons.ts';

	const items = $derived(
		(visibleNav(session.capabilities, true).find((s) => s.id === 'tenantContext')?.items ?? []).map(
			(t) => ({ href: t.href, label: $_(`nav.items.${t.key}`), icon: NAV_ICONS[t.key] })
		)
	);
</script>

<SectionNav {items} label={$_('pages.scope.sections')} />
