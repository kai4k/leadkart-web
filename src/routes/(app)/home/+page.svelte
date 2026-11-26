<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { HomeScreen } from '#lib/features/home/index.ts';

	/**
	 * /home: Home per role. Which Home the caller gets, and which cards are on it, is decided from the
	 * capabilities the server already provides (ADR 0038 N1, ADR 0076); the route itself is open to every member.
	 */
</script>

<svelte:head>
	<title>{$_('nav.items.home')} · LeadKart</title>
</svelte:head>

<HomeScreen />
