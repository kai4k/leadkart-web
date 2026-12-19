/**
 * "A read was refused until the second factor is confirmed again" (`step_up_required`): one per QueryClient
 * (query-client.ts), raised by it and shown by the company banner. Not module state: it travels with its client.
 */
export interface StepUpSignal {
	readonly needed: boolean;
	raise(): void;
	clear(): void;
}

export function createStepUpSignal(): StepUpSignal {
	let needed = $state(false);
	return {
		get needed() {
			return needed;
		},
		raise() {
			needed = true;
		},
		clear() {
			needed = false;
		}
	};
}
