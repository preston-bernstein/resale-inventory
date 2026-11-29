import { describe, it, expect, beforeEach, beforeAll, vi } from 'vitest';
import {
  CONNECTION_ID,
  EXTERNAL_LISTING_ID,
  ITEM_ID,
  beforeAllSwappa,
  beforeEachSwappa,
  buildBookListingInput,
  buildClothingListingInput,
  buildElectronicsListingInput,
  mockAssertCanAutomate,
  mockEnforcePacing,
  mockRecordListingCreated,
  mockValidateSessionReadOnly,
  mockWithSession,
  realWithSession,
  swappaSubject,
  stubStoredConnection,
} from './swappa.fixtures';
import * as swappa from '@/lib/connectors/swappa';
import { DEFAULT_TENANT_ID } from '@/lib/constants';
import { ConnectorGatingError, UnsupportedCategoryError } from '@/lib/connectors/types';
import { DRY_RUN_CREDENTIAL_MARKER } from '@/lib/connectors/playwrightSession';
import { rotateCredential } from '@/lib/connections';
import { buildConnector } from '@/lib/connectors/gate';
import {
  createListing,
  classifySwappaSuspension,
  swappaConnector,
} from '@/lib/connectors/swappa';
import {
  itGatesEveryMutationOnPacing,
  itDelegatesEachMutationOnce,
  itSurfacesDryRunPlaceholder,
  itMapsNotFound,
  itChecksHealthReadOnly,
} from './playwrightSessionCases';

const subject = swappaSubject(swappa);

async function expectCreateBlocked(reason: string, kind: string) {
  mockAssertCanAutomate.mockReturnValue({ ok: false, reason });
  const gated = buildConnector('swappa', swappaConnector);

  const err = await gated
    .createListing(buildElectronicsListingInput(CONNECTION_ID, ITEM_ID))
    .catch((e: unknown) => e);

  expect(err).toBeInstanceOf(ConnectorGatingError);
  expect((err as ConnectorGatingError).kind).toBe(kind);
  expect(mockEnforcePacing).not.toHaveBeenCalled();
  expect(mockWithSession).not.toHaveBeenCalled();
}

describe('swappa connector', () => {
  beforeAll(beforeAllSwappa);
  beforeEach(beforeEachSwappa);

  describe('pacing gate -- checked before any Playwright action', () => {
    itGatesEveryMutationOnPacing(subject);

  });
});

describe('swappa connector', () => {
  beforeAll(beforeAllSwappa);
  beforeEach(beforeEachSwappa);

  describe('category rejection (electronics-only marketplace, FR15/AC9)', () => {
    it('createListing throws UnsupportedCategoryError for category "book" as its FIRST action, never calling enforcePacing or withSession', async () => {
      await expect(
        createListing(buildBookListingInput(CONNECTION_ID, 'item-book-1')),
      ).rejects.toBeInstanceOf(UnsupportedCategoryError);
      expect(mockEnforcePacing).not.toHaveBeenCalled();
      expect(mockWithSession).not.toHaveBeenCalled();
    });

    it('createListing throws UnsupportedCategoryError for category "clothing", never calling enforcePacing or withSession', async () => {
      await expect(
        createListing(buildClothingListingInput(CONNECTION_ID, 'item-clothing-1')),
      ).rejects.toMatchObject({ platform: 'swappa', category: 'clothing' });
      expect(mockEnforcePacing).not.toHaveBeenCalled();
      expect(mockWithSession).not.toHaveBeenCalled();
    });

    it('createListing succeeds past the category gate for category "electronics" (the one category Swappa supports)', async () => {
      mockWithSession.mockResolvedValueOnce({ externalListingId: EXTERNAL_LISTING_ID });

      const result = await createListing(buildElectronicsListingInput(CONNECTION_ID, ITEM_ID));

      expect(result).toEqual({ externalListingId: EXTERNAL_LISTING_ID });
      expect(mockEnforcePacing).toHaveBeenCalledWith('swappa', CONNECTION_ID);
    });
  });
});

describe('swappa connector', () => {
  beforeAll(beforeAllSwappa);
  beforeEach(beforeEachSwappa);

  describe('gating (lib/connectors/gate.ts#buildConnector wrap) -- no network call when consent is invalid or status is not "active"', () => {
    it('createListing throws ConnectorGatingError(missing_consent) and never calls enforcePacing/withSession when consent is missing', async () => {
      await expectCreateBlocked('consent_required', 'missing_consent');
      expect(mockRecordListingCreated).not.toHaveBeenCalled();
    });

    it('createListing throws ConnectorGatingError(connection_not_active) and never calls enforcePacing/withSession when the connection status is not active', async () => {
      await expectCreateBlocked('not_active', 'connection_not_active');
    });

    it('createListing throws ConnectorGatingError(connection_not_active) and never calls enforcePacing/withSession when the connection is not found', async () => {
      mockAssertCanAutomate.mockReturnValue({ ok: false, reason: 'not_found' });
      const gated = buildConnector('swappa', swappaConnector);

      await expect(
        gated.createListing(buildElectronicsListingInput(CONNECTION_ID, ITEM_ID)),
      ).rejects.toMatchObject({ kind: 'connection_not_active' });
      expect(mockWithSession).not.toHaveBeenCalled();
    });

    it('updateListing/markSold/delist all reject with ConnectorGatingError and never call enforcePacing/withSession while the gate is closed', async () => {
      mockAssertCanAutomate.mockReturnValue({ ok: false, reason: 'not_active' });
      const gated = buildConnector('swappa', swappaConnector);

      await expect(
        gated.updateListing(EXTERNAL_LISTING_ID, DEFAULT_TENANT_ID, CONNECTION_ID, { title: 'x' }),
      ).rejects.toBeInstanceOf(ConnectorGatingError);
      await expect(gated.markSold(EXTERNAL_LISTING_ID, DEFAULT_TENANT_ID, CONNECTION_ID)).rejects.toBeInstanceOf(
        ConnectorGatingError,
      );
      await expect(gated.delist(EXTERNAL_LISTING_ID, DEFAULT_TENANT_ID, CONNECTION_ID)).rejects.toBeInstanceOf(
        ConnectorGatingError,
      );

      expect(mockEnforcePacing).not.toHaveBeenCalled();
      expect(mockWithSession).not.toHaveBeenCalled();
    });
  });
});

describe('swappa connector', () => {
  beforeAll(beforeAllSwappa);
  beforeEach(beforeEachSwappa);

  describe('gating (lib/connectors/gate.ts#buildConnector wrap) -- no network call when consent is invalid or status is not "active"', () => {
    it('createListing proceeds to enforcePacing/withSession and records the listing once the gate allows it', async () => {
      mockAssertCanAutomate.mockReturnValue({ ok: true });
      mockWithSession.mockResolvedValueOnce({ externalListingId: EXTERNAL_LISTING_ID });
      const gated = buildConnector('swappa', swappaConnector);

      const result = await gated.createListing(buildElectronicsListingInput(CONNECTION_ID, ITEM_ID));

      expect(result).toEqual({ externalListingId: EXTERNAL_LISTING_ID });
      expect(mockEnforcePacing).toHaveBeenCalledWith('swappa', CONNECTION_ID);
      expect(mockWithSession).toHaveBeenCalledTimes(1);
      expect(mockRecordListingCreated).toHaveBeenCalledWith(
        DEFAULT_TENANT_ID,
        ITEM_ID,
        'swappa',
        EXTERNAL_LISTING_ID,
      );
    });

    it('checkConnectionHealth bypasses the gate entirely -- a read-only probe, not a marketplace mutation', async () => {
      mockAssertCanAutomate.mockReturnValue({ ok: false, reason: 'not_active' });
      mockValidateSessionReadOnly.mockResolvedValue({ healthy: true });
      const gated = buildConnector('swappa', swappaConnector);

      const result = await gated.checkConnectionHealth(DEFAULT_TENANT_ID, CONNECTION_ID);

      expect(result).toEqual({ healthy: true });
      expect(mockAssertCanAutomate).not.toHaveBeenCalled();
      expect(mockValidateSessionReadOnly).toHaveBeenCalledTimes(1);
    });
  });
});

describe('swappa connector', () => {
  beforeAll(beforeAllSwappa);
  beforeEach(beforeEachSwappa);

  describe('dry-run behavior -- a placeholder/no-real-credential connection never launches a real browser', () => {
    itSurfacesDryRunPlaceholder(
      subject,
      "createListing surfaces withSession's dry-run placeholder result as-is, without inspecting or bypassing it (delegation proof, mocked withSession)",
    );

    itDelegatesEachMutationOnce(subject);

    // The two tests below drive the REAL playwrightSession.ts#withSession
    // (via vi.importActual, bypassing this file's mocked withSession) for a
    // connection whose stored credential is the reserved dry-run marker --
    // i.e. a "placeholder" credential, exactly the credential_status this
    // task calls out. This is the only place in this file that proves the
    // dry-run short-circuit itself (construct + log the intended action,
    // never import `playwright`) for platform=swappa specifically; every
    // other describe block in this file mocks withSession wholesale and can
    // only prove delegation to it (see the two tests directly above).
    it('withSession(real) resolves a dry-run placeholder and logs the intended action for a placeholder/no-real credential, without ever launching a browser or calling the action', async () => {
      stubStoredConnection({ credential: DRY_RUN_CREDENTIAL_MARKER });

      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      const action = vi.fn().mockResolvedValue('should-not-run');

      const result = await realWithSession(DEFAULT_TENANT_ID, CONNECTION_ID, action);

      expect(result).toMatchObject({ dryRun: true, platform: 'swappa', connectionId: CONNECTION_ID });
      expect(action).not.toHaveBeenCalled();
      expect(rotateCredential).not.toHaveBeenCalled();
      // Exact match, not stringContaining -- dryRunLog is called here
      // without an itemId, so the ` item=...` suffix must be entirely
      // absent, and the log line must never contain any credential value.
      expect(logSpy).toHaveBeenCalledWith('[dry-run] platform=swappa action=withSession');

      logSpy.mockRestore();
    });
  });
});

describe('swappa connector', () => {
  beforeAll(beforeAllSwappa);
  beforeEach(beforeEachSwappa);

  describe('dry-run behavior -- a placeholder/no-real-credential connection never launches a real browser', () => {
    it('withSession(real) treats an absent credential the same as the placeholder marker -- still dry-run, still no browser', async () => {
      stubStoredConnection(null);

      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      const action = vi.fn();

      const result = await realWithSession(DEFAULT_TENANT_ID, CONNECTION_ID, action);

      expect(result).toMatchObject({ dryRun: true, platform: 'swappa' });
      expect(action).not.toHaveBeenCalled();

      logSpy.mockRestore();
    });
  });

  describe('checkConnectionHealth', () => {
    itChecksHealthReadOnly(subject, 'calls validateSessionReadOnly and never withSession or enforcePacing');
  });

  describe('not_found mapping', () => {
    itMapsNotFound(subject);

  });

  describe('suspension classification', () => {
    it('classifySwappaSuspension matches known Swappa suspension/ban/under-review banner text', () => {
      expect(classifySwappaSuspension('Your account has been banned.')).not.toBeNull();
      expect(classifySwappaSuspension('Sorry, your account is temporarily suspended.')).not.toBeNull();
      expect(classifySwappaSuspension('This account is under review.')).not.toBeNull();
    });

    it('classifySwappaSuspension returns null for ambiguous/generic content', () => {
      expect(classifySwappaSuspension('')).toBeNull();
      expect(classifySwappaSuspension('<html><body>Welcome back!</body></html>')).toBeNull();
      expect(classifySwappaSuspension('Navigation timeout of 30000ms exceeded')).toBeNull();
    });
  });
});
