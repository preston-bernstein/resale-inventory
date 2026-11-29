import type { Connector } from '@/lib/connectors/types';
import type { PageSubject } from './playwrightSubject';
import { sessionMocks } from './playwrightConnectorFixtures';
import type { ListingInput } from '@/lib/connectors/types';
import { mockEnforcePacing } from './playwrightPacingMock';
import { buildBookInput, jacketInput, makeFakePageWith, wireSessionTo } from './playwrightListingBuilders';
import {
  mockWithSession,
  loadRealScrubSecrets,
  resetMocksKeepingScrub,
} from './playwrightConnectorFixtures';

// This suite mocks the shared Playwright session module
// (playwrightSession.ts's withSession/validateSessionReadOnly) and the
// pacing gate (pacing.ts's enforcePacing) wholesale -- it never launches a
// real browser or imports `playwright`, and never exercises the real
// lib/rateLimit.ts fixed-window bucket (that's pacing.test.ts's job). It
// also mocks lib/connections.ts#recordSuspensionSignal so the
// suspension-classification tests can assert on it directly. Unlike
// poshmark.test.ts, there's no persistence-layer describe block here --
// Vinted has no durable cooldown/share-cap tables to seed against a real
// scratch DB; enforcePacing is its entire ban-risk mitigation story, and
// that's a pure mock in this file.
// Partial mock: keeps the real buildSessionHooks/fillClothingFields/
// uploadSortedPhotos (pure, no I/O -- shared by every Playwright-driven
// connector, see playwrightSession.ts) so this file's wiring/category-
// field/photo-upload assertions still exercise real behavior, while
// withSession/validateSessionReadOnly (the only exports that touch
// playwright/credentials) stay mocked.
export const CONNECTION_ID = 'vinted-conn-1';

export const ITEM_ID = 'vinted-item-1';

export const EXTERNAL_LISTING_ID = 'VINTED-LISTING-1';

export const buildListingInput = (): ListingInput => jacketInput(CONNECTION_ID, ITEM_ID);

export function makeFakePage(overrides: Parameters<typeof makeFakePageWith>[1] = {}) {
  return makeFakePageWith({ url: () => `https://www.vinted.com/items/${EXTERNAL_LISTING_ID}`, isVisible: false }, overrides);
}

/** Builds a book ListingInput -- buildListingInput() above is clothing-only. */
export function buildBookListingInput(): ListingInput {
  return buildBookInput(CONNECTION_ID, 'vinted-book-item-1');
}

export function wireRealSession(page: ReturnType<typeof makeFakePage>) {
  wireSessionTo(mockWithSession, page);
}

export const beforeAllVintedPlaywrightAction = loadRealScrubSecrets;

export const beforeEachVintedPlaywrightAction = resetMocksKeepingScrub;

export { mockScrubSecrets } from './playwrightConnectorFixtures';

export function vintedSubject(connector: Connector): PageSubject {
  return {
    platform: 'vinted',
    connector,
    mocks: { ...sessionMocks, enforcePacing: mockEnforcePacing },
    makeFakePage,
    wireRealSession,
    newTarget: () => ({ connectionId: CONNECTION_ID, listingId: EXTERNAL_LISTING_ID, input: buildListingInput() }),
  };
}

