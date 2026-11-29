import { expect } from 'vitest';

/** A generated description names the device specs and no book or clothing fields. */
export function expectElectronicsText(description: string) {
  expect(description).toContain('Apple');
  expect(description).toContain('MacBook Pro');
  expect(description).toContain('M2');
  expect(description).toContain('Excellent');
  expect(description).not.toContain('ISBN:');
  expect(description).not.toContain('Size:');
}
