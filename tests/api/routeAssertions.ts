import { expect, vi } from 'vitest';
import db from '@/lib/db';

/** The second argument Next.js passes to a dynamic route handler. */
export function routeParams<T extends Record<string, string>>(params: T) {
  return { params: Promise.resolve(params) };
}

/** Assert a JSON error response: its status, then its `error` text (exact string or pattern). */
export async function expectJsonError(res: Response, status: number, message: string | RegExp) {
  expect(res.status).toBe(status);
  const body = await res.json();
  if (typeof message === 'string') {
    expect(body.error).toBe(message);
  } else {
    expect(body.error).toMatch(message);
  }
}

/** Assert a response status and hand back its parsed JSON body. */
export async function expectJsonBody(res: Response, status: number) {
  expect(res.status).toBe(status);
  return res.json();
}

/** Silence console.error and record its calls; the caller restores the spy. */
export function muteConsoleError() {
  return vi.spyOn(console, 'error').mockImplementation(() => {});
}

/** Make the next db.transaction() hand back a function that throws; the caller restores the spy. */
export function failNextTransaction() {
  return vi.spyOn(db, 'transaction').mockReturnValueOnce((() => {
    throw new Error('simulated transaction failure');
  }) as unknown as ReturnType<typeof db.transaction>);
}
