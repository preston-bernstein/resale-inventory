import { expect } from 'vitest';

/** The health check reports unhealthy and its detail never carries `secret`. */
export async function expectUnhealthyWithout(
  check: Promise<{ healthy: boolean; detail?: string }>,
  secret: string,
) {
  const result = await check;

  expect(result.healthy).toBe(false);
  expect(result.detail).not.toContain(secret);
}
