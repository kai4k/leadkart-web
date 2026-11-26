/**
 * The operator scope mutations with no write behind them, for tests of a surface that offers "enter a company":
 * the real entry (`createEnterScope`: the leave question, own company or reason dialog) runs on top of them.
 *
 *   vi.mock('#lib/features/operator/scope/queries.ts', () => import('../stubs/scope-queries-stub.ts'));
 */
import { vi } from 'vitest';

export const enterScopeMutation = () => ({
	mutateAsync: vi.fn(() => Promise.resolve()),
	reset: vi.fn()
});

export const exitScopeMutation = () => ({ mutate: vi.fn(), isPending: false });
