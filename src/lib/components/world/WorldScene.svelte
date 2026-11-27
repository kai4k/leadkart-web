<script lang="ts">
	/**
	 * WorldScene: the frame of an isometric world drawing. One SVG viewBox in the scene's own units, `meet`-scaled to
	 * whatever box it is given, so a drawing never has a size of its own in code. Decorative unless it is given a
	 * `label` (then it is an image with that name). Its vehicles move only while someone can see it: the scene is
	 * marked paused while the page is hidden or the drawing is off-screen (`pauseWhenUnseen`).
	 */
	import type { Snippet } from 'svelte';
	import type { SVGAttributes } from 'svelte/elements';
	import { pauseWhenUnseen } from './motion.ts';

	interface Props extends Omit<SVGAttributes<SVGSVGElement>, 'children' | 'viewBox'> {
		viewBox: string;
		/** a name for the drawing; without one it is decoration, hidden from assistive technology */
		label?: string;
		children: Snippet;
	}

	let { viewBox, label, children, ...rest }: Props = $props();
</script>

<svg
	{...rest}
	{viewBox}
	preserveAspectRatio="xMidYMid meet"
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
	focusable="false"
	data-world
	{@attach pauseWhenUnseen}
>
	{@render children()}
</svg>
