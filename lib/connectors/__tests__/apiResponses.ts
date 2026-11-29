import { vi } from 'vitest';
import { apiFetch } from '../apiFetch';

/**
 * Queues one apiFetch response; `ok` follows from the status. Only for suites
 * that already mock apiFetch, and imported after the module that mocks it.
 */
export function respond(status: number, body: unknown): void {
  vi.mocked(apiFetch).mockResolvedValueOnce({ status, ok: status >= 200 && status < 300, body });
}

/** Answers every apiFetch call with the same response. */
export function respondAlways(status: number, body: unknown): void {
  vi.mocked(apiFetch).mockResolvedValue({ status, ok: status >= 200 && status < 300, body });
}
