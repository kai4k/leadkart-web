/**
 * The company scope tree's heading is the company's name inside the tenant-context banner (outside `<main>`). The
 * banner's `<h1>` carries this id and the shell's `<main>` is labelled by it, so the skip link's target is named by
 * the page's heading and a screen-reader user who skips to main meets it.
 */
export const TENANT_CONTEXT_TITLE_ID = 'tenant-context-title';

/** True while the banner is the page's header (the scope layout set the flag and a context is open). */
export function bannerIsHeading(pageData: object): boolean {
	const data = pageData as { tenantContext?: unknown; tenantContextTitle?: boolean };
	return Boolean(data.tenantContext) && data.tenantContextTitle === true;
}
