/**
 * A save mutation a test drives: what the grid sent, a reactive error and pending flag, and the success callback the
 * grid handed to `mutate` (the test calls it, as TanStack does once the save lands).
 */
export interface FakeSave {
	sent: { vars: unknown; onSuccess?: () => void; onError?: (error: Error) => void }[];
	resets: number;
	error: Error | null;
	pending: boolean;
	readonly mutation: {
		readonly error: Error | null;
		readonly isPending: boolean;
		mutate(
			vars: unknown,
			options?: { onSuccess?: () => void; onError?: (error: Error) => void }
		): void;
		mutateAsync(vars: unknown): Promise<unknown>;
		reset(): void;
	};
}

export function createFakeSave(): FakeSave {
	let error = $state<Error | null>(null);
	let pending = $state(false);
	const self: FakeSave = {
		sent: [],
		resets: 0,
		get error() {
			return error;
		},
		set error(next) {
			error = next;
		},
		get pending() {
			return pending;
		},
		set pending(next) {
			pending = next;
		},
		mutation: {
			get error() {
				return error;
			},
			get isPending() {
				return pending;
			},
			mutate(vars, options) {
				self.sent.push({ vars, ...options });
			},
			mutateAsync(vars) {
				self.sent.push({ vars });
				return Promise.resolve(null);
			},
			reset() {
				self.resets += 1;
			}
		}
	};
	return self;
}
