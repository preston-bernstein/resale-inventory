import { vi } from 'vitest';
import type { Connector } from '@/lib/connectors/types';
import type { PageSubject } from './playwrightSubject';
import { mockWithSession, sessionMocks } from './playwrightConnectorFixtures';
import { mockEnforcePacing } from './playwrightPacingMock';
import {
  shirtInput,
  makeFakePageWith,
  wireSessionTo,
} from './playwrightListingBuilders';

// mercari.ts never touches the DB directly (unlike poshmark.ts, which has a
// durable relist-cooldown/share-cap persistence layer) -- every mutating
// method's ban-risk mitigation is lib/connectors/pacing.ts's in-memory
// enforcePacing() instead. So this suite mocks all three of mercari.ts's
// external collaborators wholesale: the shared Playwright session module
// (withSession/validateSessionReadOnly), lib/connections.ts#
// recordSuspensionSignal, and lib/connectors/pacing.ts#enforcePacing. No
// real browser is ever launched and no real DB row is ever required.
// Partial mock: keeps the real buildSessionHooks/fillClothingFields/
// uploadSortedPhotos (pure, no I/O -- shared by every Playwright-driven
// connector, see playwrightSession.ts) so this file's wiring/category-
// field/photo-upload assertions still exercise real behavior, while
// withSession/validateSessionReadOnly (the only exports that touch
// playwright/credentials) stay mocked.
export function makeFakePage(overrides: Parameters<typeof makeFakePageWith>[1] = {}) {
  return makeFakePageWith({ url: () => 'https://www.mercari.com/us/item/m12345678/', isVisible: false }, overrides);
}

export function wireRealSession(page: ReturnType<typeof makeFakePage>) {
  wireSessionTo(mockWithSession, page);
}

export const beforeEachMercariPlaywrightAction = () => {
  vi.clearAllMocks();
};

export { mockRecordSuspensionSignal, mockValidateSessionReadOnly, mockWithSession, mockScrubSecrets } from './playwrightConnectorFixtures';

export function mercariSubject(connector: Connector): PageSubject {
  return {
    platform: 'mercari',
    connector,
    mocks: { ...sessionMocks, enforcePacing: mockEnforcePacing },
    makeFakePage,
    wireRealSession,
    newTarget: () => ({ connectionId: 'conn-1', listingId: 'MERC-1', input: shirtInput('conn-1', 'item-1') }),
  };
}

export { mockEnforcePacing } from './playwrightPacingMock';

export {
  buildBookInput as buildBookListingInput,
  buildElectronicsInput as buildElectronicsListingInput,
} from './playwrightListingBuilders';
export { shirtInput as buildListingInput } from './playwrightListingBuilders';
