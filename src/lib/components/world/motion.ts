import type { Attachment } from 'svelte/attachments';

/**
 * Stops a world scene's ambient motion while nobody can see it: the page is hidden (another tab, a minimised
 * window) or the scene is scrolled off-screen. It only sets `data-world-paused` on the scene; the CSS pauses the
 * animations (`animation-play-state`), so there is no loop in script and nothing to tick. Reduced motion is the
 * CSS's job too: there the vehicles have no animation at all.
 */
export const pauseWhenUnseen: Attachment<Element> = (node) => {
	let offscreen = false;
	const sync = () => node.toggleAttribute('data-world-paused', offscreen || document.hidden);
	const io =
		typeof IntersectionObserver === 'undefined'
			? undefined
			: new IntersectionObserver((entries) => {
					const last = entries.at(-1);
					if (!last) return;
					offscreen = !last.isIntersecting;
					sync();
				});
	io?.observe(node);
	document.addEventListener('visibilitychange', sync);
	sync();
	return () => {
		io?.disconnect();
		document.removeEventListener('visibilitychange', sync);
	};
};
