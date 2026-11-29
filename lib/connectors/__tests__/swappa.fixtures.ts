// Registers the gate mocks: must come before the connector is imported.
import './gateMocks';
import { vi } from 'vitest';
import type { Connector } from '@/lib/connectors/types';
import type { PageSubject } from './playwrightSubject';
import { sessionMocks } from './playwrightConnectorFixtures';
import type { ListingInput } from '@/lib/connectors/types';
import { mockEnforcePacing } from './playwrightPacingMock';
import { getConnection, getDecryptedCredential } from '@/lib/connections';
import {
  jacketInput,
  buildElectronicsInput,
  makeFakePageWith,
  wireSessionTo,
} from './playwrightListingBuilders';
import {
  mockWithSession,
  loadRealScrubSecrets,
  resetMocksKeepingScrub,
} from './playwrightConnectorFixtures';

// This suite mocks the shared Playwright session module
// (playwrightSession.ts's withSession/validateSessionReadOnly) and the
// pacing gate (pacing.ts's enforcePacing) wholesale -- it never launches a
// real browser or imports `playwright`, and never exercises the real
// in-memory rate-limit bucket (that's pacing.test.ts's job). It also mocks
// lib/connections.ts#recordSuspensionSignal/getDecryptedCredential/
// getConnection/rotateCredential (the latter three only used by the
// "dry-run behavior" describe block below, which drives the REAL
// playwrightSession.ts#withSession directly via vi.importActual to prove
// Swappa's own dry-run log line, without ever touching this file's mocked
// withSession). Like grailed.test.ts/vinted.test.ts (this file's structural
// model, since swappa.ts was built to mirror grailed.ts), there's no
// persistence-layer describe block here -- Swappa has no durable cooldown/
// share-cap tables to seed against a real scratch DB; enforcePacing is its
// entire ban-risk mitigation story, and that's a pure mock in this file.
// Partial mock: keeps the real buildSessionHooks/isElementVisible (pure, no
// I/O -- shared by every Playwright-driven connector, see
// playwrightSession.ts) so this file's wiring/suspension-check assertions
// still exercise real behavior, while withSession/validateSessionReadOnly
// (the only exports that touch playwright/credentials) stay mocked.
// getDecryptedCredential/getConnection/rotateCredential are only exercised
// directly by the "dry-run behavior" describe block (against the REAL
// withSession); every other describe block in this file only needs
// recordSuspensionSignal mocked.
// Mocked so the "gating" describe block can drive buildConnector('swappa',
// swappaConnector) (lib/connectors/gate.ts) against a controllable
// consent/connection-status result, without hitting the real DB-backed
// lib/automationGate.ts/lib/consent.ts, and without recordListingCreated
// touching the real item_platforms table.
export let realWithSession: (typeof import('@/lib/connectors/playwrightSession'))['withSession'];

export const CONNECTION_ID = 'swappa-conn-1';

export const ITEM_ID = 'swappa-item-1';

export const EXTERNAL_LISTING_ID = 'SWAPPA-LISTING-1';

/** Clothing ListingInput -- used only by the category-rejection tests below. */
export function buildClothingListingInput(connectionId: string, itemId: string): ListingInput {
  return jacketInput(connectionId, itemId);
}

export function makeFakePage(overrides: Parameters<typeof makeFakePageWith>[1] = {}) {
  return makeFakePageWith({ url: () => `https://swappa.com/listings/${EXTERNAL_LISTING_ID}`, isVisible: false }, overrides);
}

export function wireRealSession(page: ReturnType<typeof makeFakePage>) {
  wireSessionTo(mockWithSession, page);
}

export const beforeAllSwappa = async () => {
  await loadRealScrubSecrets();
  const sessionActual = await vi.importActual<typeof import('@/lib/connectors/playwrightSession')>(
    '@/lib/connectors/playwrightSession',
  );
  realWithSession = sessionActual.withSession;
};

export const beforeEachSwappa = resetMocksKeepingScrub;

export const FAKE_CREDENTIAL = 'super-secret-swappa-password';

export { mockRecordSuspensionSignal, mockValidateSessionReadOnly, mockWithSession, mockScrubSecrets } from './playwrightConnectorFixtures';

export function swappaSubject(connector: Connector): PageSubject {
  return {
    platform: 'swappa',
    connector,
    mocks: { ...sessionMocks, enforcePacing: mockEnforcePacing },
    makeFakePage,
    wireRealSession,
    newTarget: () => ({ connectionId: CONNECTION_ID, listingId: EXTERNAL_LISTING_ID, input: buildElectronicsInput(CONNECTION_ID, ITEM_ID) }),
  };
}

/** An active stored connection whose credential is `credential`, for the real withSession. */
export function stubStoredConnection(credential: { credential: string } | null): void {
  vi.mocked(getConnection).mockReturnValue({
    id: CONNECTION_ID,
    platform: 'swappa',
    status: 'active',
    lastVerifiedAt: null,
    createdAt: '',
    updatedAt: '',
  });
  vi.mocked(getDecryptedCredential).mockReturnValue(credential);
}

export { mockEnforcePacing } from './playwrightPacingMock';

export {
  buildBookInput as buildBookListingInput,
  buildElectronicsInput as buildElectronicsListingInput,
} from './playwrightListingBuilders';

export { mockAssertCanAutomate, mockRecordListingCreated } from './gateMocks';
