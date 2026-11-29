import type { Connector } from '@/lib/connectors/types';
import type { PageSubject } from './playwrightSubject';
import { sessionMocks } from './playwrightConnectorFixtures';
import { mockEnforcePacing } from './playwrightPacingMock';
import type { ListingInput } from '@/lib/connectors/types';
import {
  buildClothingInput,
  makeFakePageWith,
  wireSessionTo,
} from './playwrightListingBuilders';
import {
  mockWithSession,
  loadRealScrubSecrets,
  resetMocksKeepingScrub,
} from './playwrightConnectorFixtures';

// This suite mocks playwrightSession.ts's withSession/validateSessionReadOnly
// and pacing.ts's enforcePacing wholesale -- it never launches a real
// browser or imports `playwright`, and never exercises the real in-memory
// rate-limit bucket (that's pacing.test.ts's job). It also mocks
// lib/connections.ts#recordSuspensionSignal so the suspension-classification
// tests can assert on it directly.
// Partial mock: keeps the real buildSessionHooks/fillClothingFields (pure,
// no I/O -- shared by every Playwright-driven connector, see
// playwrightSession.ts) so this file's wiring/category-field assertions
// still exercise real behavior, while withSession/validateSessionReadOnly
// (the only exports that touch playwright/credentials) stay mocked.
export function buildListingInput(connectionId: string, itemId: string): ListingInput {
  return buildClothingInput(connectionId, itemId, { title: 'Test Jacket', priceCents: 12000, color: 'Black' });
}

export function makeFakePage(overrides: Parameters<typeof makeFakePageWith>[1] = {}) {
  return makeFakePageWith({ url: () => 'https://www.grailed.com/listings/123456-test-jacket', isVisible: false }, overrides);
}

export function wireRealSession(page: ReturnType<typeof makeFakePage>) {
  wireSessionTo(mockWithSession, page);
}

export const beforeAllGrailed = loadRealScrubSecrets;

export const beforeEachGrailed = resetMocksKeepingScrub;

export { mockWithSession, mockScrubSecrets } from './playwrightConnectorFixtures';

export function grailedSubject(connector: Connector): PageSubject {
  return {
    platform: 'grailed',
    connector,
    mocks: { ...sessionMocks, enforcePacing: mockEnforcePacing },
    makeFakePage,
    wireRealSession,
    newTarget: () => ({ connectionId: 'conn-1', listingId: 'GR-1', input: buildListingInput('conn-1', 'item-1') }),
  };
}

export { mockEnforcePacing } from './playwrightPacingMock';

export { buildBookInput as buildBookListingInput, buildElectronicsInput as buildElectronicsListingInput } from './playwrightListingBuilders';
