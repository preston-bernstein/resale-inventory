import { describe, it, expect, beforeEach, beforeAll } from 'vitest';
import {
  beforeAllGrailed,
  beforeEachGrailed,
  buildBookListingInput,
  buildElectronicsListingInput,
  buildListingInput,
  makeFakePage,
  mockEnforcePacing,
  mockScrubSecrets,
  mockWithSession,
  wireRealSession,
  grailedSubject,
} from './grailed.fixtures';
import * as grailed from '@/lib/connectors/grailed';
import { DEFAULT_TENANT_ID } from '@/lib/constants';
import { ConnectorRateLimitedError } from '@/lib/connectors/types';
import {
  createListing,
  updateListing,
  markSold,
  delist,
  classifyGrailedSuspension,
  grailedConnector,
} from '@/lib/connectors/grailed';
import {
  itDelegatesEachMutationOnce,
  itChecksHealthReadOnly,
  itExposesAllConnectorMethods,
} from './playwrightSessionCases';
import {
  itRecordsOneSuspensionSignal,
  itIgnoresTransientFailures,
  itScrubsWithEmptySecrets,
  itChecksAuthSelector,
  itPerformsLogin,
} from './playwrightHookCases';

import type { ActionPages } from './playwrightPageActionCases';
import type { FormCase } from './playwrightDescriptionCases';
import {
  expectStaticSelectors,
  expectClothingFills,
  expectElectronicsDescription,
  itAnchorsListingId,
} from './playwrightCreateCases';
import { expectSubmittedListing } from './playwrightCreateCases';
import { describeDescriptionCases } from './playwrightDescriptionCases';
import { describeListingPageActions } from './playwrightPageActionCases';

const subject = grailedSubject(grailed);
const pages: ActionPages = {
  noun: 'listing',
  missingId: 'GR-404',
  editUrl: (id) => `https://www.grailed.com/listings/${id}/edit`,
  detailUrl: (id) => `https://www.grailed.com/listings/${id}`,
  notFoundSelector: '[data-testid="listing-not-found"]',
  form: 'listing',
  detail: 'listing',
};
const form: FormCase = {
  form: 'listing',
  clothing: () => buildListingInput('conn-1', 'item-1'),
  book: () => buildBookListingInput('conn-1', 'item-book-1'),
};

describe('grailed connector', () => {
  beforeAll(beforeAllGrailed);
  beforeEach(beforeEachGrailed);

  describe('pacing gate', () => {
    it('createListing calls enforcePacing before withSession', async () => {
      mockWithSession.mockResolvedValue({ externalListingId: 'GR-1' });

      await createListing(buildListingInput('conn-1', 'item-1'));

      expect(mockEnforcePacing).toHaveBeenCalledWith('grailed', 'conn-1');
      expect(mockWithSession).toHaveBeenCalledTimes(1);
      // enforcePacing must be invoked strictly before withSession, per its
      // call order in the mock's invocation history.
      const pacingOrder = mockEnforcePacing.mock.invocationCallOrder[0];
      const sessionOrder = mockWithSession.mock.invocationCallOrder[0];
      expect(pacingOrder).toBeLessThan(sessionOrder);
    });

    it('propagates ConnectorRateLimitedError from createListing WITHOUT ever calling withSession', async () => {
      mockEnforcePacing.mockImplementation(() => {
        throw new ConnectorRateLimitedError('grailed', 'conn-1');
      });

      await expect(createListing(buildListingInput('conn-1', 'item-1'))).rejects.toBeInstanceOf(
        ConnectorRateLimitedError,
      );
      expect(mockWithSession).not.toHaveBeenCalled();
    });

    it('propagates ConnectorRateLimitedError from updateListing WITHOUT ever calling withSession', async () => {
      mockEnforcePacing.mockImplementation(() => {
        throw new ConnectorRateLimitedError('grailed', 'conn-1');
      });

      await expect(
        updateListing('GR-1', DEFAULT_TENANT_ID, 'conn-1', { title: 'New title' }),
      ).rejects.toBeInstanceOf(ConnectorRateLimitedError);
      expect(mockEnforcePacing).toHaveBeenCalledWith('grailed', 'conn-1');
      expect(mockWithSession).not.toHaveBeenCalled();
    });
  });
});

describe('grailed connector', () => {
  beforeAll(beforeAllGrailed);
  beforeEach(beforeEachGrailed);

  describe('pacing gate', () => {
    it('propagates ConnectorRateLimitedError from markSold WITHOUT ever calling withSession', async () => {
      mockEnforcePacing.mockImplementation(() => {
        throw new ConnectorRateLimitedError('grailed', 'conn-1');
      });

      await expect(markSold('GR-1', DEFAULT_TENANT_ID, 'conn-1')).rejects.toBeInstanceOf(
        ConnectorRateLimitedError,
      );
      expect(mockEnforcePacing).toHaveBeenCalledWith('grailed', 'conn-1');
      expect(mockWithSession).not.toHaveBeenCalled();
    });

    it('propagates ConnectorRateLimitedError from delist WITHOUT ever calling withSession', async () => {
      mockEnforcePacing.mockImplementation(() => {
        throw new ConnectorRateLimitedError('grailed', 'conn-1');
      });

      await expect(delist('GR-1', DEFAULT_TENANT_ID, 'conn-1')).rejects.toBeInstanceOf(
        ConnectorRateLimitedError,
      );
      expect(mockEnforcePacing).toHaveBeenCalledWith('grailed', 'conn-1');
      expect(mockWithSession).not.toHaveBeenCalled();
    });
  });
});

describe('grailed connector', () => {
  beforeAll(beforeAllGrailed);
  beforeEach(beforeEachGrailed);

  describe('delegation to the shared Playwright session harness', () => {
    itDelegatesEachMutationOnce(subject);

    it('dry-run mode (a withSession resolving with a dryRun payload) never launches a real browser context -- proven via delegation to the mocked withSession rather than a real browser assertion', async () => {
      // withSession itself owns dry-run detection (playwrightSession.ts) --
      // this connector never inspects the credential or decides dry-run
      // status itself, it just always delegates to withSession. So the way
      // to prove "dry-run never launches a browser" from this file's vantage
      // point is to prove createListing/etc never do anything BUT delegate
      // to withSession -- no direct playwright import, no bypass path.
      mockWithSession.mockResolvedValueOnce({ dryRun: true, platform: 'grailed', connectionId: 'conn-1' });

      const result = await createListing(buildListingInput('conn-1', 'item-1'));

      expect(result).toEqual({ dryRun: true, platform: 'grailed', connectionId: 'conn-1' });
      expect(mockWithSession).toHaveBeenCalledTimes(1);
      expect(mockWithSession).toHaveBeenCalledWith(
        DEFAULT_TENANT_ID,
        'conn-1',
        expect.any(Function),
        expect.any(Object),
      );
    });
  });

  describe('checkConnectionHealth', () => {
    itChecksHealthReadOnly(subject, 'calls validateSessionReadOnly and never enforcePacing or withSession');
  });
});

describe('grailed connector', () => {
  beforeAll(beforeAllGrailed);
  beforeEach(beforeEachGrailed);

  describe('suspension classification', () => {
    it('classifyGrailedSuspension matches known Grailed suspension/ban banner text', () => {
      expect(classifyGrailedSuspension('Your account has been banned.')).not.toBeNull();
      expect(classifyGrailedSuspension('Sorry, your account is temporarily suspended.')).not.toBeNull();
      expect(classifyGrailedSuspension('This account is under review.')).not.toBeNull();
    });

    it('classifyGrailedSuspension returns null for ambiguous/generic content', () => {
      expect(classifyGrailedSuspension('')).toBeNull();
      expect(classifyGrailedSuspension('<html><body>Welcome back!</body></html>')).toBeNull();
      expect(classifyGrailedSuspension('Navigation timeout of 30000ms exceeded')).toBeNull();
    });

    itRecordsOneSuspensionSignal(subject, {
      banner: 'Your account has been banned for policy violations.',
      // The reason comes from the static pattern match, never raw page content.
      checkReason: (reason) => expect(reason).not.toContain('policy violations'),
    });

    itIgnoresTransientFailures(
      subject,
      'does not record a suspension signal for a transient/ambiguous failure (e.g. navigation timeout, or unrelated content)',
    );
  });
});

describe('grailed connector', () => {
  beforeAll(beforeAllGrailed);
  beforeEach(beforeEachGrailed);

  describe('createListingAction (real callback invoked via a wired withSession)', () => {
    it('navigates to the sell form, fills title/description/price by VALUE, submits, waits for /listings/, and extracts the id from the resulting URL', async () => {
      const page = makeFakePage({ url: () => 'https://www.grailed.com/listings/998877-cool-jacket' });
      wireRealSession(page);

      const input = buildListingInput('conn-1', 'item-1');
      const result = await createListing(input);

      expect(page.goto).toHaveBeenCalledWith('https://www.grailed.com/sell');
      expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-title-input"]', 'Test Jacket');
      expect(page.fill).toHaveBeenCalledWith(
        '[data-testid="listing-description-input"]',
        expect.stringContaining('Brand: Acme'),
      );
      expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-price-input"]', '120.00');
      expectSubmittedListing(page, result);

      expectStaticSelectors(page, input.title);
    });

    it('falls back to input.itemId when the post-submit URL does not match the expected /listings/<digits> shape', async () => {
      const page = makeFakePage({ url: () => 'https://www.grailed.com/sell' });
      wireRealSession(page);

      const result = await createListing(buildListingInput('conn-1', 'item-fallback-1'));

      expect(result).toEqual({ externalListingId: 'item-fallback-1' });
    });

    itAnchorsListingId(subject, {
      listingUrl: 'https://www.grailed.com/listings/445566',
      inputFor: (itemId) => buildListingInput('conn-1', itemId),
    });

    it('fills brand/size/color for a clothing listing using the details VALUES', async () => {
      const page = makeFakePage();
      wireRealSession(page);

      await createListing(buildListingInput('conn-1', 'item-1'));

      expectClothingFills(page, 'Black');
    });
  });
});

describe('grailed connector', () => {
  beforeAll(beforeAllGrailed);
  beforeEach(beforeEachGrailed);

  describe('createListingAction (real callback invoked via a wired withSession)', () => {
    it('is a no-op for category-specific fields on a book listing', async () => {
      const page = makeFakePage();
      wireRealSession(page);

      await createListing(buildBookListingInput('conn-1', 'item-book-1'));

      const categoryFillCalls = page.fill.mock.calls.filter(([selector]) =>
        selector.startsWith('[data-testid="listing-brand-input"]'),
      );
      expect(categoryFillCalls).toHaveLength(0);
    });

    it('creates an electronics listing with brand/model/processor/condition in description, excluding book/clothing fields', async () => {
      const page = makeFakePage();
      wireRealSession(page);

      await createListing(buildElectronicsListingInput('conn-1', 'item-elec-1'));

      expectElectronicsDescription(page);
    });
  });

  describeListingPageActions(subject, pages);
});

describe('grailed connector', () => {
  beforeAll(beforeAllGrailed);
  beforeEach(beforeEachGrailed);

  describe('suspension regex: \\s+ (one-or-more) vs \\s (exactly-one) boundary cases', () => {
    it('grailed pattern 1 (account has been banned) matches with double spaces at every gap', () => {
      expect(classifyGrailedSuspension('Your account  has  been  banned.')).not.toBeNull();
    });

    it('grailed pattern 2 (your account is/has been ... suspended) matches with double spaces at every gap', () => {
      expect(
        classifyGrailedSuspension('your  account  has  been  temporarily  suspended for review.'),
      ).not.toBeNull();
    });

    it('grailed pattern 2 matches without "temporarily" -- that group is optional, not mandatory', () => {
      expect(classifyGrailedSuspension('Your account is suspended.')).not.toBeNull();
    });

    it('grailed pattern 3 (account is under review) matches with double spaces at every gap', () => {
      expect(classifyGrailedSuspension('account  is  under  review')).not.toBeNull();
    });

    it('grailed pattern 4 (violated of our/grailed\'s terms/polic) matches with double spaces at every gap', () => {
      expect(classifyGrailedSuspension('This is a violation  of  our  terms of service.')).not.toBeNull();
    });

    it('grailed pattern 4 matches "graileds" (no apostrophe) -- the apostrophe is optional, not mandatory', () => {
      expect(classifyGrailedSuspension('This is a violation of graileds policy.')).not.toBeNull();
    });
  });

  describe('detectAndRecordSuspension scrubs with an empty secrets list', () => {
    itScrubsWithEmptySecrets(subject, {
      banner: 'Your account has been banned.',
      scrubSecrets: mockScrubSecrets,
    });
  });

  describe('isAuthenticatedGrailedSession checks the EXACT selector string', () => {
    itChecksAuthSelector(
      subject,
      '[data-testid="sell-nav-link"]',
      'validateSession reports authenticated only when isVisible is asked for the real sell-nav selector',
    );

  });
});

describe('grailed connector', () => {
  beforeAll(beforeAllGrailed);
  beforeEach(beforeEachGrailed);

  describe('performLogin session hook (invoked directly against a fake page)', () => {
    itPerformsLogin(subject, {
      name: 'navigates to /login, fills the credential VALUE, submits, and waits for the sell-nav selector',
      loginUrl: 'https://www.grailed.com/login',
      navSelector: '[data-testid="sell-nav-link"]',
    });
  });

  describeDescriptionCases(subject, form, 'Black');

  describe('grailedConnector', () => {
    itExposesAllConnectorMethods(grailedConnector, grailed);
  });
});
