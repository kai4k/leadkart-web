import { spentCommandIds } from './command-id.ts';

/**
 * The id of a command Go de-duplicates (`X-Command-Id`), owned by the INTENT, not by a dialog opening or a press:
 * Go stores only the answers of calls that succeeded, per caller and id, with a hash of the body, so
 *  - the same request sent again after a failure (lost answer, 502, timeout) must carry the same id, or a part-done
 *    call is done twice; and
 *  - another request must never reuse an id (`idempotency.key_reuse`).
 * The key is whatever names the request (its serialised body, a row and its version). The id is dropped only after a
 * 2xx. One instance lives as long as the screen that sends the commands, never at module level.
 */
export interface CommandIds {
	/** The command's id: the same one on every ask until `settle`. */
	of(key: string): string;
	/** The command succeeded: its id is done with. */
	settle(key: string): void;
	/** Send under the command's id; the id is settled when `send` resolves and kept when it rejects. */
	run<T>(key: string, send: (commandId: string) => Promise<T>): Promise<T>;
}

export function createCommandIds(): CommandIds {
	const ids = new Map<string, string>();
	const of = (key: string): string => {
		let id = ids.get(key);
		if (!id || spentCommandIds.has(id)) ids.set(key, (id = crypto.randomUUID()));
		return id;
	};
	const settle = (key: string): void => void ids.delete(key);
	return {
		of,
		settle,
		async run(key, send) {
			const answer = await send(of(key));
			settle(key);
			return answer;
		}
	};
}
