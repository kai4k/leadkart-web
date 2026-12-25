/**
 * Go's file, streamed on this origin. Only a type the route expects goes out, never sniffed, and everything goes out
 * sandboxed: nothing in it may ever run as a page of ours (`+server` responses get no CSP from Kit). A printed
 * document may use its own style and inline pictures.
 */
export const HTML_TYPES = ['text/html'];
export const IMAGE_TYPES = ['image/png', 'image/jpeg'];

/** The response to send, or null when Go answered another type (its body is dropped). */
export function streamFile(
	upstream: Response,
	types: readonly string[],
	extra: Record<string, string> = {}
): Response | null {
	const type = upstream.headers.get('content-type');
	const media = type?.split(';')[0].trim().toLowerCase();
	if (type === null || media === undefined || !types.includes(media)) {
		void upstream.body?.cancel();
		return null;
	}
	const headers = new Headers({
		...extra,
		'content-type': media === 'text/html' ? 'text/html; charset=utf-8' : media,
		'cache-control': 'private, no-store',
		'x-content-type-options': 'nosniff',
		'content-security-policy': HTML_TYPES.includes(media)
			? "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox"
			: "default-src 'none'; sandbox"
	});
	const disposition = upstream.headers.get('content-disposition');
	if (disposition !== null) headers.set('content-disposition', disposition);
	return new Response(upstream.body, { headers });
}
