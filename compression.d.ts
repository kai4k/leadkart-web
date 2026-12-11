/**
 * The one export of `compression` that `server.ts` uses: a Connect-style middleware factory (its own typings are not
 * shipped; @types/compression would be a second dependency for one signature).
 */
declare module 'compression' {
	import type { IncomingMessage, ServerResponse } from 'node:http';

	export default function compression(options?: {
		threshold?: number | string;
	}): (req: IncomingMessage, res: ServerResponse, next: (error?: unknown) => void) => void;
}
