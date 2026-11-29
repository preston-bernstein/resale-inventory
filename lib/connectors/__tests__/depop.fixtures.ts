import { vi } from 'vitest';
import type { Connector } from '@/lib/connectors/types';
import type { WiredSubject } from './playwrightSubject';
import { fakePage, wireNewPage } from './playwrightWiredPage';
import { sessionMocks } from './playwrightConnectorFixtures';
import type { ListingInput } from '@/lib/connectors/types';
import { mockEnforcePacing } from './playwrightPacingMock';
import { buildBookInput, jacketInput, makeFakePageWith } from './playwrightListingBuilders';

// This suite mocks the shared Playwright session module
// (playwrightSession.ts's withSession/validateSessionReadOnly) and the
// pacing gate (pacing.ts's enforcePacing) wholesale -- it never launches a
// real browser or imports `playwright`, and never exercises the real
// lib/rateLimit.ts fixed-window bucket (that's pacing.test.ts's job). It
// also mocks lib/connections.ts#recordSuspensionSignal so the
// suspension-classification tests can assert on it directly. Unlike
// poshmark.test.ts, there's no persistence-layer describe block here --
// Depop has no durable cooldown/share-cap tables to seed against a real
// scratch DB; enforcePacing is its entire ban-risk mitigation story, and
// that's a pure mock in this file.
// Partial mock: keeps the real buildSessionHooks/fillClothingFields/
// uploadSortedPhotos (pure, no I/O -- shared by every Playwright-driven
// connector, see playwrightSession.ts) so this file's wiring/category-
// field/photo-upload assertions still exercise real behavior, while
// withSession/validateSessionReadOnly (the only exports that touch
// playwright/credentials) stay mocked.
export const CONNECTION_ID = 'depop-conn-1';

export const ITEM_ID = 'depop-item-1';

export const EXTERNAL_LISTING_ID = 'DEPOP-LISTING-1';

export const buildListingInput = (): ListingInput => jacketInput(CONNECTION_ID, ITEM_ID);

export function makeFakePage(overrides: Parameters<typeof makeFakePageWith>[1] = {}) {
  return makeFakePageWith({ url: () => `https://www.depop.com/products/${EXTERNAL_LISTING_ID}/`, isVisible: true }, overrides);
}

export function buildBookListingInput(): ListingInput {
  return buildBookInput(CONNECTION_ID, ITEM_ID);
}

export const beforeEachDepopPlaywrightAction = () => {
  // resetAllMocks (not clearAllMocks) -- several tests below set
  // mockEnforcePacing's implementation to throw; clearAllMocks only
  // clears call history, leaving that throwing implementation to leak
  // into the next test. resetAllMocks restores every mock to a bare
  // vi.fn() with no implementation, so enforcePacing is a no-op again by
  // default.
  vi.resetAllMocks();
};

export const beforeEachRealWithSession = () => {
  wireNewPage(makeFakePage);
};

export const wireFreshPage = () => wireNewPage(makeFakePage);

export { mockWithSession } from './playwrightConnectorFixtures';

export function depopSubject(connector: Connector): WiredSubject {
  return {
    platform: 'depop',
    connector,
    mocks: { ...sessionMocks, enforcePacing: mockEnforcePacing },
    makeFakePage,
    page: () => fakePage,
    newTarget: () => ({ connectionId: CONNECTION_ID, listingId: EXTERNAL_LISTING_ID, input: buildListingInput() }),
  };
}

export { fakePage } from './playwrightWiredPage';
