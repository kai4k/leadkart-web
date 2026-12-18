/**
 * The submit of a money write, once: `createCommandSubmit(mutation)` returns `submit(payload)`, which sends the payload
 * with the `commandId` Go answers a repeated command from. The id belongs to the payload: the same payload keeps its id
 * until the write has answered (a press sent again after a lost answer is one command), a changed payload is a new
 * command, and so is the next submit after an answer (`utils/command-id.ts`). A component calls `submit` and holds no id.
 *
 * One per open sheet, dialog or pane (create it where the mutation is created).
 */
import { createCommandIds } from '#lib/utils/command-id.ts';

export function createCommandSubmit<P extends { commandId: string }, R>(mutation: {
	mutateAsync(payload: P): Promise<R>;
}): (payload: Omit<P, 'commandId'>) => Promise<R> {
	const ids = createCommandIds();
	return async (payload) => {
		const answer = await mutation.mutateAsync({ ...payload, commandId: ids.idFor(payload) } as P);
		ids.settled();
		return answer;
	};
}
