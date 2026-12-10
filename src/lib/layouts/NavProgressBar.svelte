<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { navigating } from '$app/state';

	/**
	 * Top-of-viewport navigation progress bar — Stripe / Linear / GitHub canon.
	 *
	 * `navigating` is non-null while SvelteKit is processing a client-side
	 * navigation (server load, page module load, etc.). On long server loads
	 * (operator scope tenant fetch, capabilities bootstrap) the bar gives the
	 * user immediate feedback that something is happening.
	 *
	 * 200ms delay before the bar appears so quick navigations (cached, no
	 * server load) don't flash. The opacity transition smooths the entrance.
	 *
	 * Exposed to assistive technology only while it is showing (a hidden bar outside a landmark is
	 * an axe `region` finding and says nothing). Two-phase progression: a fast 0→70% sweep over the first ~300ms, then
	 * idle until the navigation completes. Stripe's NProgress is the canonical
	 * implementation; this is a Svelte 5 native take.
	 */
	let visible = $state(false);
	let progress = $state(0);

	$effect(() => {
		// Track every timer this $effect run schedules so the cleanup
		// returned to Svelte can clear them on re-run / teardown. Without
		// this, three setTimeout handles (show, progress-ramp, fade-out)
		// could leak across re-runs and fire stale state updates.
		const timers: ReturnType<typeof setTimeout>[] = [];

		if (navigating.to) {
			// Delay the bar by 200ms — most nav completes inside that window.
			timers.push(
				setTimeout(() => {
					visible = true;
					progress = 0;
					// Ramp to 70% quickly, then ease — feels responsive without
					// promising completion before the network finishes.
					timers.push(setTimeout(() => (progress = 70), 16));
				}, 200)
			);
		} else if (visible) {
			// On navigation end: jump to 100, then fade.
			progress = 100;
			timers.push(
				setTimeout(() => {
					visible = false;
					progress = 0;
				}, 250)
			);
		}

		return () => {
			for (const t of timers) clearTimeout(t);
		};
	});
</script>

<div
	class="lk-nav-progress"
	class:lk-nav-progress--visible={visible}
	{...visible
		? {
				role: 'progressbar',
				'aria-label': $_('common.loadingNextPage'),
				'aria-valuemin': 0,
				'aria-valuemax': 100,
				'aria-valuenow': progress
			}
		: { 'aria-hidden': 'true' }}
>
	<div class="lk-nav-progress-bar" style="transform: scaleX({progress / 100});"></div>
</div>

<style>
	.lk-nav-progress {
		position: fixed;
		inset-block-start: 0;
		inset-inline: 0;
		block-size: var(--border-medium);
		z-index: var(--z-toast, 1000);
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.2s ease-out;
	}
	.lk-nav-progress--visible {
		opacity: 1;
	}
	.lk-nav-progress-bar {
		block-size: 100%;
		inline-size: 100%;
		background: var(--primary-indicator);
		transform-origin: left;
		transform: scaleX(0);
		transition: transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);
		box-shadow: 0 0 0.5rem var(--primary-indicator);
	}
	@media (prefers-reduced-motion: reduce) {
		.lk-nav-progress {
			transition: none;
		}
		.lk-nav-progress-bar {
			transition: none;
		}
	}
</style>
