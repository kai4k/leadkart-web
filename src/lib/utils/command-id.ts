/**
 * The `X-Command-Id` of a money write: the key Go answers a repeated command from, so a submit sent twice (a lost
 * answer, a press after a network failure) records the money once.
 *
 * A component sends through `createCommandSubmit(mutation)` (`#lib/api/command-submit.ts`), which holds one
 * `createCommandIds()` for the sheet or dialog and adds the id to every send: the receipts, payments and credit
 * applications, and their cancels, reversals, refunds, dismissals and try-agains. `idFor(body)` gives the id of the submit this body belongs to: the
 * same body keeps its id until `settled()` (the write answered 2xx); a changed body is a new command and gets a new id,
 * and so does the next submit after a success. It follows the latest body only: going back to an earlier one is a new
 * command again, never the old id, so a command is never replayed against a form the person has since changed.
 */
export interface CommandIds {
	idFor(body: unknown): string;
	settled(): void;
}

/** Ids Go refused as already saved (`idempotency.already_applied`): the next ask for the same body gets a new one. */
export const spentCommandIds = new Set<string>();

export function createCommandIds(): CommandIds {
	let last: { body: string; id: string } | undefined;
	return {
		idFor(body) {
			const key = JSON.stringify(body);
			if (last?.body !== key || spentCommandIds.has(last.id))
				last = { body: key, id: crypto.randomUUID() };
			return last.id;
		},
		settled() {
			last = undefined;
		}
	};
}

/** The header Go answers a repeated money command from: the id `createCommandIds` holds for the submit. */
export const commandHeader = (commandId: string) => ({ 'X-Command-Id': commandId });
