/**
 * Root layout load. With adapter-node, SSR is enabled by default.
 * No route group opts out:
 *   (auth) routes: SSR on (the Split desk frame and the form paint on the first byte, and the forms work
 *     without JavaScript; the page holds no secret: the BFF sets cookies in the action, never in the page)
 *   (app) routes: SSR on (server loads run for auth guard + capabilities)
 *
 * prerender is false globally — we ship a Node server, not a static site.
 */
export const prerender = false;
