/**
 * Static files the offline shell never needs: link-preview images, Windows tiles, the 512 px icons
 * (about 400 kB), the crawlers' robots.txt and the import templates (fetched on an import view only). They are fetched
 * from the network on demand and are not part of the precache list.
 * Pinned by name; the precache LIST is the only thing this changes (no fetch handler, cache name or
 * private-cache rule depends on it).
 */
const NOT_PRECACHED = [
	/(?:^|\/)og-image-[\w-]*\.png$/,
	/(?:^|\/)mstile-[\w-]*\.png$/,
	/(?:^|\/)android-chrome-512x512\.png$/,
	/(?:^|\/)maskable-512x512\.png$/,
	/(?:^|\/)robots\.txt$/,
	/(?:^|\/)import-templates\//
];

/**
 * Build output the install leaves out: the import file reader's worker (SheetJS, about 123 kB gzip), which only an
 * import view starts. It is fetched then, like a lazy chunk; the offline shell never needs it.
 */
const NOT_PRECACHED_BUILD = [/(?:^|\/)_app\/immutable\/workers\//];

export function isPrecached(path: string): boolean {
	return !NOT_PRECACHED.some((re) => re.test(path));
}

export function isPrecachedBuildPath(path: string): boolean {
	return !NOT_PRECACHED_BUILD.some((re) => re.test(path));
}
