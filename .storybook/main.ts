import type { StorybookConfig } from '@storybook/sveltekit';

/**
 * Storybook 11 — Svelte 5 + SvelteKit 3 + Vite 8 + Tailwind 4.
 *
 * Stories live next to the primitives they document
 * (src/lib/components/**\/*.stories.ts). Adding a primitive without a
 * companion story is caught at PR review for now; the
 * scripts/arch/check-component-inventory.mjs gate covers presence.
 * Svelte CSF (`defineMeta`) is built into the framework package since
 * Storybook 11, so stories import it from `@storybook/sveltekit`.
 *
 * Visual-regression Wave-3 wiring: `npx storybook build` plus the
 * Storybook Vitest addon (Storybook 11 dropped `test-storybook`) once a
 * meaningful proportion of primitives has stories. Until then,
 * snapshots aren't reliable enough to gate CI.
 */
const config: StorybookConfig = {
	framework: '@storybook/sveltekit',
	stories: [
		'../src/lib/components/**/*.stories.@(ts|svelte)',
		'../src/lib/features/**/*.stories.@(ts|svelte)'
	],
	addons: ['@storybook/addon-a11y'],
	staticDirs: ['../static'],
	core: {
		disableTelemetry: true,
		disableWhatsNewNotifications: true
	},
	docs: {
		autodocs: 'tag'
	},
	storySorts: [
		{ order: ['Foundations', 'UI', 'Form', 'Data', 'Feedback', 'Overlay', 'Navigation'] }
	]
};

export default config;
