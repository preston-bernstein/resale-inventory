import { vi } from 'vitest';
import type { ListingInput } from '../types';

// Mocks shared by the ebay and etsy suites. getDecryptedCredential and
// recordSuspensionSignal are mocked at the '@/lib/connections' boundary (etsy
// reads shop_id through the former; ebay never calls it).
// getFreshAccessToken's freshness, caching and refresh logic is covered by
// apiCredential.test.ts, so a test hands back a fake token directly instead of
// wiring a stored-credential/exchange round trip.
vi.mock('@/lib/connections', () => ({
  getDecryptedCredential: vi.fn(),
  recordSuspensionSignal: vi.fn(),
}));

vi.mock('../apiCredential', () => ({
  getFreshAccessToken: vi.fn(),
}));

vi.mock('../apiFetch', () => ({
  apiFetch: vi.fn(),
}));

export const TENANT_ID = 'tenant-1';

export const CONNECTION_ID = 'conn-1';

export function baseInput(overrides: Partial<ListingInput> = {}): ListingInput {
  return {
    itemId: 'item-1',
    tenantId: TENANT_ID,
    connectionId: CONNECTION_ID,
    title: 'The Great Gatsby',
    priceCents: 1999,
    category: 'book',
    details: {
      isbn: '9780743273565',
      author: 'F. Scott Fitzgerald',
      publisher: 'Scribner',
      condition: 'Good',
    },
    photos: [],
    ...overrides,
  };
}
