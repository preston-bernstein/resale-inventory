import { vi } from 'vitest';
import type { Mock } from 'vitest';
import type { BookCondition } from '@/lib/constants';
import type { Connector, ListingInput } from '@/lib/connectors/types';
import { assertCanAutomate } from '@/lib/automationGate';
import { recordListingCreated } from '@/lib/connectors/itemPlatformsWrite';

// lib/automationGate.ts and lib/connectors/itemPlatformsWrite.ts both hit the
// real DB (better-sqlite3), so the gate and registry suites mock both.
vi.mock('@/lib/automationGate', () => ({
  assertCanAutomate: vi.fn(),
}));
vi.mock('@/lib/connectors/itemPlatformsWrite', () => ({
  recordListingCreated: vi.fn(),
}));

// Casting through `unknown` (never `any`, which the eslint config forbids)
// lets a suite return any reason string, wider than the real function's type.
export const mockAssertCanAutomate = assertCanAutomate as unknown as Mock;
export const mockRecordListingCreated = recordListingCreated as unknown as Mock;

export function fakeConnector(externalListingId: string): Connector {
  return {
    createListing: vi.fn().mockResolvedValue({ externalListingId }),
    updateListing: vi.fn().mockResolvedValue({ ok: true }),
    markSold: vi.fn().mockResolvedValue({ ok: true }),
    delist: vi.fn().mockResolvedValue({ ok: true }),
    checkConnectionHealth: vi.fn().mockResolvedValue({ healthy: true }),
  };
}

export function makeListingInput(overrides: Partial<ListingInput> = {}): ListingInput {
  return {
    itemId: 'item-1',
    tenantId: 'tenant-1',
    connectionId: 'conn-1',
    title: 'Test Book',
    priceCents: 1000,
    category: 'book',
    details: {
      isbn: '9780000000000',
      author: 'Test Author',
      publisher: null,
      condition: 'Good' as BookCondition,
    },
    photos: [],
    ...overrides,
  };
}
