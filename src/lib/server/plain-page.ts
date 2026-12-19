/**
 * A one-line HTML answer for a route the browser opens itself (a document link), where there is no app page to draw:
 * no script, no style, so its CSP allows nothing; never cached. `line` is the BFF's own fixed text, never anything from
 * a request or from Go.
 */
export function plainPage(
	status: number,
	line: string,
	headers: Record<string, string> = {}
): Response {
	return new Response(
		`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${line}</title></head><body><p>${line}</p></body></html>`,
		{
			status,
			headers: {
				'content-type': 'text/html; charset=utf-8',
				'cache-control': 'private, no-store',
				'content-security-policy': "default-src 'none'",
				...headers
			}
		}
	);
}
