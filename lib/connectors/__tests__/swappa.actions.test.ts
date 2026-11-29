import { describe, it, expect, beforeEach, beforeAll, vi } from 'vitest';
import {
  CONNECTION_ID,
  EXTERNAL_LISTING_ID,
  FAKE_CREDENTIAL,
  ITEM_ID,
  beforeAllSwappa,
  beforeEachSwappa,
  buildElectronicsListingInput,
  makeFakePage,
  mockRecordSuspensionSignal,
  mockScrubSecrets,
  mockValidateSessionReadOnly,
  mockWithSession,
  realWithSession,
  wireRealSession,
  swappaSubject,
  stubStoredConnection,
} from './swappa.fixtures';
import * as swappa from '@/lib/connectors/swappa';
import { DEFAULT_TENANT_ID } from '@/lib/constants';
import { DRY_RUN_CREDENTIAL_MARKER } from '@/lib/connectors/playwrightSession';
import { createListing, checkConnectionHealth, swappaConnector } from '@/lib/connectors/swappa';
import { itExposesAllConnectorMethods } from './playwrightSessionCases';
import {
  itRecordsOneSuspensionSignal,
  itIgnoresTransientFailures,
  itScrubsWithEmptySecrets,
  itChecksAuthSelector,
} from './playwrightHookCases';

import type { ActionPages } from './playwrightPageActionCases';
import { expectStaticSelectors, itAnchorsListingId } from './playwrightCreateCases';
import { expectSubmittedListing } from './playwrightCreateCases';
import { describeListingPageActions } from './playwrightPageActionCases';

const subject = swappaSubject(swappa);
const pages: ActionPages = {
  noun: 'listing',
  missingId: 'SW-404',
  editUrl: (id) => `https://swappa.com/listings/${id}/edit`,
  detailUrl: (id) => `https://swappa.com/listings/${id}`,
  notFoundSelector: '[data-testid="listing-not-found"]',
  form: 'listing',
  detail: 'listing',
};

describe('swappa connector', () => {
  beforeAll(beforeAllSwappa);
  beforeEach(beforeEachSwappa);

  describe('suspension classification', () => {
    itRecordsOneSuspensionSignal(subject, {
      banner: 'Your account has been banned for policy violations.',
    });

    itIgnoresTransientFailures(
      subject,
      'does not record a suspension signal for a transient/ambiguous failure (e.g. navigation timeout)',
    );
  });
});

describe('swappa connector', () => {
  beforeAll(beforeAllSwappa);
  beforeEach(beforeEachSwappa);

  describe('createListingAction (real callback invoked via a wired withSession) -- valid electronics listing', () => {
    it('navigates to /sell, fills title/description/price/device-spec fields by VALUE, submits, waits for /listings/, and extracts the id from the resulting URL', async () => {
      const page = makeFakePage({ url: () => 'https://swappa.com/listings/998877-macbook-pro' });
      wireRealSession(page);

      const input = buildElectronicsListingInput(CONNECTION_ID, ITEM_ID);
      const result = await createListing(input);

      expect(page.goto).toHaveBeenCalledWith('https://swappa.com/sell');
      expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-title-input"]', 'Test MacBook Pro');
      expect(page.fill).toHaveBeenCalledWith(
        '[data-testid="listing-description-input"]',
        'Brand: Apple\nModel: MacBook Pro\nProcessor: M2\nRAM: 16GB\nStorage: 512GB\nScreen: 14"\nBattery Health: 92%\nBattery Cycles: 50\nCondition: Excellent',
      );
      expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-price-input"]', '1500.00');
      expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-device-type-input"]', 'laptop');
      expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-brand-input"]', 'Apple');
      expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-model-input"]', 'MacBook Pro');
      expectSubmittedListing(page, result);

      expectStaticSelectors(page, input.title);
    });

    it('falls back to input.itemId when the post-submit URL cannot be parsed for a listing id', async () => {
      const page = makeFakePage({ url: () => 'https://swappa.com/sell' });
      wireRealSession(page);

      const result = await createListing(buildElectronicsListingInput(CONNECTION_ID, 'item-fallback-1'));

      expect(result).toEqual({ externalListingId: 'item-fallback-1' });
    });

    itAnchorsListingId(subject, {
      listingUrl: 'https://swappa.com/listings/445566',
      inputFor: (itemId) => buildElectronicsListingInput(CONNECTION_ID, itemId),
    });

  });

  describeListingPageActions(subject, pages);
});

describe('swappa connector', () => {
  beforeAll(beforeAllSwappa);
  beforeEach(beforeEachSwappa);

  describe('isAuthenticatedSwappaSession checks the EXACT selector string', () => {
    itChecksAuthSelector(
      subject,
      '[data-testid="account-nav-link"]',
      'validateSession reports authenticated only when isVisible is asked for the real account-nav selector',
    );

  });

  describe('credential scrubbing', () => {
    it('performLogin fills the credential by VALUE only -- it never appears in any selector string passed to fill/click/goto', async () => {
      mockWithSession.mockResolvedValueOnce({ externalListingId: EXTERNAL_LISTING_ID });
      await createListing(buildElectronicsListingInput(CONNECTION_ID, ITEM_ID));
      const hooks = mockWithSession.mock.calls[0][3];

      const page = makeFakePage();
      await hooks.performLogin(page, FAKE_CREDENTIAL);

      expect(page.goto).toHaveBeenCalledWith('https://swappa.com/login');
      expect(page.fill).toHaveBeenCalledWith('[data-testid="login-form-password-input"]', FAKE_CREDENTIAL);
      expect(page.click).toHaveBeenCalledWith('[data-testid="login-form-submit-button"]');
      expect(page.waitForSelector).toHaveBeenCalledWith('[data-testid="account-nav-link"]', {
        timeout: 15000,
      });

      // The credential must never leak into a SELECTOR argument (only ever
      // into a fill() VALUE argument) -- checked across every fill/click/
      // goto/waitForSelector call this hook made.
      for (const call of page.fill.mock.calls) {
        expect(call[0]).not.toContain(FAKE_CREDENTIAL);
      }
      for (const call of page.click.mock.calls) {
        expect(call[0]).not.toContain(FAKE_CREDENTIAL);
      }
      expect((page.goto.mock.calls[0][0] as string)).not.toContain(FAKE_CREDENTIAL);
      expect((page.waitForSelector.mock.calls[0][0] as string)).not.toContain(FAKE_CREDENTIAL);
    });
  });
});

describe('swappa connector', () => {
  beforeAll(beforeAllSwappa);
  beforeEach(beforeEachSwappa);

  describe('credential scrubbing', () => {
    it('a suspension-shaped page whose raw content happens to contain a credential-like string never leaks it into the recorded suspension reason (the reason is built purely from the static pattern match, never raw page content)', async () => {
      mockValidateSessionReadOnly.mockResolvedValue({ healthy: false });
      await checkConnectionHealth(DEFAULT_TENANT_ID, CONNECTION_ID);
      const hooks = mockValidateSessionReadOnly.mock.calls[0][2];

      const page = makeFakePage({
        content: async () =>
          `Your account has been banned. debug: session-credential=${FAKE_CREDENTIAL}`,
      });

      await hooks.validateSession(page);

      expect(mockRecordSuspensionSignal).toHaveBeenCalledTimes(1);
      const [, , reasonArg] = mockRecordSuspensionSignal.mock.calls[0];
      expect(typeof reasonArg).toBe('string');
      expect(reasonArg).not.toContain(FAKE_CREDENTIAL);
    });

    itScrubsWithEmptySecrets(subject, {
      banner: 'Your account has been banned.',
      scrubSecrets: mockScrubSecrets,
      name: 'calls scrubSecrets(reason, []) for the suspension reason -- never a non-empty secrets array, and never the raw credential',
    });

    it('the dry-run log line never contains any credential value', async () => {
      stubStoredConnection({ credential: DRY_RUN_CREDENTIAL_MARKER });

      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      await realWithSession(DEFAULT_TENANT_ID, CONNECTION_ID, vi.fn());

      expect(logSpy).toHaveBeenCalledWith('[dry-run] platform=swappa action=withSession');
      for (const call of logSpy.mock.calls) {
        expect(String(call[0])).not.toContain(FAKE_CREDENTIAL);
      }
      logSpy.mockRestore();
    });
  });

  describe('swappaConnector export shape', () => {
    itExposesAllConnectorMethods(swappaConnector, swappa, 'exposes all 5 Connector methods, wired to the real implementations (not an empty stub)');
  });
});
