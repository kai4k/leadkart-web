/**
 * Leaving while members are being activated, or while the result holds temporary passwords nobody has saved yet,
 * asks first (review I2): the passwords are shown once and cannot be fetched again. The Team list's "Activate members"
 * sheet and the member pane's single Activate share it. Kept out of the lazy activation chunk: the pane installs the
 * guard before its first Activate loads that chunk.
 */
import { useLeaveGuard } from '#lib/hooks/use-leave-guard.svelte.ts';
import type { Activation } from './activation.svelte.ts';
import { ACTIVATION_LEAVE_GUARD } from './view-models-activation.ts';

/** Call during component initialisation; `activation` may be null until the first run is made. */
export function useActivationLeaveGuard(activation: () => Activation | null): void {
	useLeaveGuard(() => activation()?.unsaved ?? false, ACTIVATION_LEAVE_GUARD);
}
