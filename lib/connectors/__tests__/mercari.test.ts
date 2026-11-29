import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  beforeEachMercariPlaywrightAction,
  buildBookListingInput,
  buildListingInput,
  makeFakePage,
  mockEnforcePacing,
  mockRecordSuspensionSignal,
  mockValidateSessionReadOnly,
  mockWithSession,
  wireRealSession,
  mercariSubject,
} from './mercari.fixtures';
import * as mercari from '@/lib/connectors/mercari';
import { DEFAULT_TENANT_ID } from '@/lib/constants';
import { ConnectorRateLimitedError } from '@/lib/connectors/types';
import {
  createListing,
  updateListing,
  markSold,
  delist,
  checkConnectionHealth,
  classifyMercariSuspension,
} from '@/lib/connectors/mercari';
import {
  itDelegatesEachMutationOnce,
  itSurfacesDryRunPlaceholder,
  itChecksHealthReadOnly,
} from './playwrightSessionCases';
import { itRecordsOneSuspensionSignal, itIgnoresTransientFailures } from './playwrightHookCases';
import {
  expectStaticSelectors,
  expectClothingFills,
  itSkipsUploadWithoutPhotos,
} from './playwrightCreateCases';
import { captureThrown } from './captureThrown';
import { expectSortedPhotoUpload } from './playwrightCreateCases';

const subject = mercariSubject(mercari);

function itClicksOnExistingMercariItem(method: 'markSold' | 'delist', verb: string, testId: string) {
  it('navigates to the item detail page and returns not_found without clicking when the item is missing', async () => {
    const page = makeFakePage({ isVisible: vi.fn().mockResolvedValue(true) });
    wireRealSession(page);

    const result = await mercari[method]('MERC-404', DEFAULT_TENANT_ID, 'conn-1');

    expect(page.goto).toHaveBeenCalledWith('https://www.mercari.com/us/item/MERC-404/');
    expect(result).toEqual({ ok: false, reason: 'not_found' });
    expect(page.click).not.toHaveBeenCalled();
  });

  it(`clicks ${verb} and returns ok when the item exists`, async () => {
    const page = makeFakePage();
    wireRealSession(page);

    const result = await mercari[method]('MERC-1', DEFAULT_TENANT_ID, 'conn-1');

    expect(page.click).toHaveBeenCalledWith(`[data-testid="${testId}"]`);
    expect(result).toEqual({ ok: true });
  });
}

describe('mercari playwright action layer', () => {
  beforeEach(beforeEachMercariPlaywrightAction);

  describe('dry-run / delegation to the shared Playwright session harness', () => {
    itDelegatesEachMutationOnce(
      subject,
      'createListing/updateListing/markSold/delist never launch a browser context themselves -- each delegates to the mocked withSession exactly once',
    );

    itSurfacesDryRunPlaceholder(
      subject,
      'dry-run mode never launches a browser context -- withSession (mocked here, the sole choke point for playwright/browser access) resolving a dry-run-shaped result is exactly what mercari.ts sees and returns, with no separate browser-launch path of its own',
    );
  });
});

describe('mercari playwright action layer', () => {
  beforeEach(beforeEachMercariPlaywrightAction);

  describe('pacing gate', () => {
    it('createListing propagates ConnectorRateLimitedError from enforcePacing and never calls withSession', async () => {
      const connectionId = 'conn-rate-limited';
      const itemId = 'item-1';
      mockEnforcePacing.mockImplementation(() => {
        throw new ConnectorRateLimitedError('mercari', connectionId);
      });

      const caught = await captureThrown(() => createListing(buildListingInput(connectionId, itemId)));

      expect(caught).toBeInstanceOf(ConnectorRateLimitedError);
      expect(mockEnforcePacing).toHaveBeenCalledWith('mercari', connectionId);
      expect(mockWithSession).not.toHaveBeenCalled();
    });

    it('updateListing propagates ConnectorRateLimitedError and never calls withSession', async () => {
      const connectionId = 'conn-rate-limited';
      mockEnforcePacing.mockImplementation(() => {
        throw new ConnectorRateLimitedError('mercari', connectionId);
      });

      await expect(
        updateListing('MERC-1', DEFAULT_TENANT_ID, connectionId, { title: 'New title' }),
      ).rejects.toBeInstanceOf(ConnectorRateLimitedError);
      expect(mockWithSession).not.toHaveBeenCalled();
    });

    it('markSold propagates ConnectorRateLimitedError and never calls withSession', async () => {
      const connectionId = 'conn-rate-limited';
      mockEnforcePacing.mockImplementation(() => {
        throw new ConnectorRateLimitedError('mercari', connectionId);
      });

      await expect(markSold('MERC-1', DEFAULT_TENANT_ID, connectionId)).rejects.toBeInstanceOf(
        ConnectorRateLimitedError,
      );
      expect(mockWithSession).not.toHaveBeenCalled();
    });
  });
});

describe('mercari playwright action layer', () => {
  beforeEach(beforeEachMercariPlaywrightAction);

  describe('pacing gate', () => {
    it('delist propagates ConnectorRateLimitedError and never calls withSession', async () => {
      const connectionId = 'conn-rate-limited';
      mockEnforcePacing.mockImplementation(() => {
        throw new ConnectorRateLimitedError('mercari', connectionId);
      });

      await expect(delist('MERC-1', DEFAULT_TENANT_ID, connectionId)).rejects.toBeInstanceOf(
        ConnectorRateLimitedError,
      );
      expect(mockWithSession).not.toHaveBeenCalled();
    });

    it('calls enforcePacing before withSession on a successful call', async () => {
      const connectionId = 'conn-ok';
      const itemId = 'item-1';
      const callOrder: string[] = [];
      mockEnforcePacing.mockImplementation(() => {
        callOrder.push('enforcePacing');
      });
      mockWithSession.mockImplementation(async () => {
        callOrder.push('withSession');
        return { externalListingId: 'MERC-NEW-1' };
      });

      await createListing(buildListingInput(connectionId, itemId));

      expect(callOrder).toEqual(['enforcePacing', 'withSession']);
    });
  });

  describe('checkConnectionHealth', () => {
    itChecksHealthReadOnly(subject, 'calls validateSessionReadOnly and never enforcePacing or withSession');
  });
});

describe('mercari playwright action layer', () => {
  beforeEach(beforeEachMercariPlaywrightAction);

  describe('suspension classification', () => {
    it('classifyMercariSuspension matches known Mercari suspension/restriction banner text', () => {
      expect(classifyMercariSuspension('Your account has been deactivated.')).not.toBeNull();
      expect(classifyMercariSuspension('Sorry, your account is temporarily restricted.')).not.toBeNull();
      expect(classifyMercariSuspension('This account has been suspended for violations of our terms.')).not.toBeNull();
    });

    it('classifyMercariSuspension returns null for ambiguous/generic content', () => {
      expect(classifyMercariSuspension('')).toBeNull();
      expect(classifyMercariSuspension('<html><body>Welcome back!</body></html>')).toBeNull();
      expect(classifyMercariSuspension('Navigation timeout of 30000ms exceeded')).toBeNull();
    });

    itRecordsOneSuspensionSignal(subject, {
      banner: 'Your account has been deactivated for policy violations.',
      // Not a raw banner string: scrubSecrets ran over it.
      checkReason: (reason) => expect(reason).not.toBe('Your account has been deactivated for policy violations.'),
    });

    itIgnoresTransientFailures(
      subject,
      'does not record a suspension signal for a transient/ambiguous failure (e.g. navigation timeout, or unrelated content)',
    );
  });
});

describe('mercari playwright action layer', () => {
  beforeEach(beforeEachMercariPlaywrightAction);

  describe('createListingAction (real callback invoked via a wired withSession)', () => {
    it('navigates to the sell form, fills title/description/price by VALUE, submits, and extracts the id from the resulting URL', async () => {
      const page = makeFakePage({ url: () => 'https://www.mercari.com/us/item/m99887766/' });
      wireRealSession(page);

      const input = buildListingInput('conn-1', 'item-1');
      const result = await createListing(input);

      expect(page.goto).toHaveBeenCalledWith('https://www.mercari.com/sell/');
      expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-title-input"]', 'Test Shirt');
      expect(page.fill).toHaveBeenCalledWith(
        '[data-testid="listing-description-input"]',
        expect.stringContaining('Brand: Acme'),
      );
      expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-price-input"]', '25.00');
      expect(page.click).toHaveBeenCalledWith('[data-testid="list-item-submit-button"]');
      expect(result).toEqual({ externalListingId: 'm99887766' });

      expectStaticSelectors(page, input.title);
    });

    it('falls back to input.itemId when the post-submit URL does not match the expected /item/<id>/ shape', async () => {
      const page = makeFakePage({ url: () => 'https://www.mercari.com/sell/' });
      wireRealSession(page);

      const input = buildListingInput('conn-1', 'item-fallback-1');
      const result = await createListing(input);

      expect(result).toEqual({ externalListingId: 'item-fallback-1' });
    });

    it('fills brand/size/color for a clothing listing using the details VALUES, never a book checkbox', async () => {
      const page = makeFakePage();
      wireRealSession(page);

      await createListing(buildListingInput('conn-1', 'item-1'));

      expectClothingFills(page, 'Blue');
      expect(page.check).not.toHaveBeenCalled();
    });
  });
});

describe('mercari playwright action layer', () => {
  beforeEach(beforeEachMercariPlaywrightAction);

  describe('createListingAction (real callback invoked via a wired withSession)', () => {
    it('checks the Books category checkbox for a book listing instead of filling brand/size/color', async () => {
      const page = makeFakePage();
      wireRealSession(page);

      await createListing(buildBookListingInput('conn-1', 'item-book-1'));

      expect(page.check).toHaveBeenCalledWith('[data-testid="listing-category-books"]');
      expect(page.fill).not.toHaveBeenCalledWith('[data-testid="listing-brand-input"]', expect.anything());
    });

    it('uploads photos sorted by sort_order, passing paths by VALUE to setInputFiles, WITHOUT mutating the caller\'s photos array', async () => {
      await expectSortedPhotoUpload(subject, buildListingInput('conn-1', 'item-1'), '[data-testid="listing-photo-upload-input"]');
    });

    itSkipsUploadWithoutPhotos(subject, () => buildListingInput('conn-1', 'item-1'));
  });
});

describe('mercari playwright action layer', () => {
  beforeEach(beforeEachMercariPlaywrightAction);

  describe('updateListingAction (real callback invoked via a wired withSession)', () => {
    it('navigates to the item edit page and returns not_found without filling/clicking anything when the item is missing', async () => {
      const page = makeFakePage({ isVisible: vi.fn().mockResolvedValue(true) });
      wireRealSession(page);

      const result = await updateListing('MERC-404', DEFAULT_TENANT_ID, 'conn-1', { title: 'New title' });

      expect(page.goto).toHaveBeenCalledWith('https://www.mercari.com/us/sell/edit/MERC-404/');
      expect(result).toEqual({ ok: false, reason: 'not_found' });
      expect(page.fill).not.toHaveBeenCalled();
      expect(page.click).not.toHaveBeenCalled();
    });

    it('fills only the patched fields by VALUE and saves when the item exists', async () => {
      const page = makeFakePage();
      wireRealSession(page);

      const result = await updateListing('MERC-1', DEFAULT_TENANT_ID, 'conn-1', { title: 'Updated Title' });

      expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-title-input"]', 'Updated Title');
      expect(page.fill).not.toHaveBeenCalledWith('[data-testid="listing-price-input"]', expect.anything());
      expect(page.click).toHaveBeenCalledWith('[data-testid="listing-save-button"]');
      expect(result).toEqual({ ok: true });
    });

    it('fills price when patched, formatted as dollars from priceCents', async () => {
      const page = makeFakePage();
      wireRealSession(page);

      await updateListing('MERC-1', DEFAULT_TENANT_ID, 'conn-1', { priceCents: 999 });

      expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-price-input"]', '9.99');
    });
  });

  describe('markSoldAction (real callback invoked via a wired withSession)', () => {
    itClicksOnExistingMercariItem('markSold', 'mark-as-sold', 'listing-mark-as-sold-button');
  });

  describe('delistAction (real callback invoked via a wired withSession)', () => {
    itClicksOnExistingMercariItem('delist', 'delist', 'listing-delist-button');
  });
});

describe('mercari playwright action layer', () => {
  beforeEach(beforeEachMercariPlaywrightAction);

  describe('suspension classification -- regex boundary cases', () => {
    it('matches "restricted" without "temporarily" (the group is optional)', () => {
      expect(classifyMercariSuspension('Your account is restricted.')).not.toBeNull();
    });

    it('matches "locked" as a synonym alongside restricted/suspended', () => {
      expect(classifyMercariSuspension('Your account has been temporarily locked.')).not.toBeNull();
    });

    it('matches the bare "account suspension" phrase (pattern 3), independent of the "your account is/has been" phrasing', () => {
      expect(classifyMercariSuspension('Reason: account suspension')).not.toBeNull();
    });

    it('matches "violation" (singular, no -s) and "policy" for the terms/polic pattern', () => {
      expect(classifyMercariSuspension('This is a violation of our policy.')).not.toBeNull();
    });

    it('matches "mercari\'s terms" with the apostrophe present', () => {
      expect(classifyMercariSuspension("This is a violation of mercari's terms of service.")).not.toBeNull();
    });

    it('does NOT match "account closed" -- Mercari patterns cover deactivated/disabled, not closed', () => {
      expect(classifyMercariSuspension('Your account has been closed by you.')).toBeNull();
    });

    it('does NOT match generic "restricted" without "your account" context', () => {
      expect(classifyMercariSuspension('This item is restricted in your region.')).toBeNull();
    });

    it('does NOT match "terms" alone without a preceding violation phrase', () => {
      expect(classifyMercariSuspension('Please review our terms and policies.')).toBeNull();
    });
  });
});

describe('mercari playwright action layer', () => {
  beforeEach(beforeEachMercariPlaywrightAction);

  describe('validateSession hook runs the suspension check independent of auth result', () => {
    it('records a suspension signal even when isAuthenticatedMercariSession would report true (account nav still visible)', async () => {
      mockValidateSessionReadOnly.mockResolvedValue({ healthy: false });
      await checkConnectionHealth(DEFAULT_TENANT_ID, 'conn-both');
      const hooks = mockValidateSessionReadOnly.mock.calls[0][2];

      const page = makeFakePage({
        isVisible: vi.fn().mockResolvedValue(true), // nav chrome renders (looks "authenticated")
        content: async () => 'Your account has been deactivated for policy violations.',
      });

      const authenticated = await hooks.validateSession(page);

      expect(authenticated).toBe(true);
      expect(mockRecordSuspensionSignal).toHaveBeenCalledTimes(1);
    });
  });
});
