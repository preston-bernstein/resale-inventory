import { describe, it, expect, beforeEach } from 'vitest';
import {
  EXTERNAL_LISTING_ID,
  beforeEachRealWithSession,
  beforeEachDepopPlaywrightAction,
  buildListingInput,
  fakePage,
  depopSubject,
} from './depop.fixtures';
import * as depop from '@/lib/connectors/depop';
import { createListing, classifyDepopSuspension } from '@/lib/connectors/depop';
import { itGatesEveryMutationOnPacing } from './playwrightSessionCases';
import { itRecordsOneSuspensionSignal, itIgnoresTransientFailures } from './playwrightHookCases';
import { itSkipsColorWhenNull } from './playwrightWiredSessionCases';
import { expectClothingFills } from './playwrightCreateCases';
import { describeSessionDelegation } from './playwrightSessionCases';

const subject = depopSubject(depop);

describe('depop playwright action layer', () => {
  beforeEach(beforeEachDepopPlaywrightAction);

  describe('pacing gate -- checked before any Playwright action', () => {
    itGatesEveryMutationOnPacing(subject);

  });

  describeSessionDelegation(subject, 'Depop');
});

describe('depop playwright action layer', () => {
  beforeEach(beforeEachDepopPlaywrightAction);

  describe('suspension classification', () => {
    it('classifyDepopSuspension matches known Depop suspension/restriction banner text', () => {
      expect(classifyDepopSuspension('Your account has been suspended.')).not.toBeNull();
      expect(classifyDepopSuspension('This account has been banned for policy violations.')).not.toBeNull();
      expect(classifyDepopSuspension('Sorry, your account is temporarily restricted.')).not.toBeNull();
    });

    it('classifyDepopSuspension returns null for ambiguous/generic content', () => {
      expect(classifyDepopSuspension('')).toBeNull();
      expect(classifyDepopSuspension('<html><body>Welcome back!</body></html>')).toBeNull();
      expect(classifyDepopSuspension('Navigation timeout of 30000ms exceeded')).toBeNull();
    });

    it('classifyDepopSuspension matches "violation"/"violated" without a trailing s (the s is optional, not required)', () => {
      expect(classifyDepopSuspension('Account disabled: violation of our terms.')).not.toBeNull();
      expect(classifyDepopSuspension('Account disabled: violated of our terms.')).not.toBeNull();
    });

    it('classifyDepopSuspension matches "depops terms" without an apostrophe (the apostrophe is optional, not required)', () => {
      expect(classifyDepopSuspension('Account disabled: violation of depops terms.')).not.toBeNull();
    });

    it('classifyDepopSuspension matches across runs of multiple whitespace characters between words, never requiring exactly one space', () => {
      expect(classifyDepopSuspension('Your  account  has  been  disabled.')).not.toBeNull();
      expect(classifyDepopSuspension('Your  account  has  been  suspended.')).not.toBeNull();
      expect(classifyDepopSuspension('Your  account  has  been  banned.')).not.toBeNull();
      expect(classifyDepopSuspension('Your  account  is  temporarily  restricted.')).not.toBeNull();
      expect(classifyDepopSuspension('Your account has  been restricted.')).not.toBeNull();
      expect(
        classifyDepopSuspension('Account disabled due to violation  of  our  terms.'),
      ).not.toBeNull();
    });

    it('classifyDepopSuspension matches the "has been restricted" branch (not just "is restricted"), and matches "restricted" without the optional "temporarily"', () => {
      expect(classifyDepopSuspension('Your account has been restricted.')).not.toBeNull();
      expect(classifyDepopSuspension('Your account is restricted.')).not.toBeNull();
    });

    itRecordsOneSuspensionSignal(subject, {
      banner: 'Your account has been suspended for policy violations.',
    });
  });
});

describe('depop playwright action layer', () => {
  beforeEach(beforeEachDepopPlaywrightAction);

  describe('suspension classification', () => {
    itIgnoresTransientFailures(
      subject,
      'does not record a suspension signal for a transient/ambiguous failure (e.g. navigation timeout)',
    );
  });

  // The describes below make mockWithSession actually INVOKE the action
  // callback passed to it (instead of just recording that it was called),
  // against a fake Playwright page -- so the real navigation/fill/click/
  // extraction logic inside createListingAction/updateListingAction/
  // markSoldAction/delistAction executes under test.
  describe('createListingAction (real withSession callback invoked)', () => {
    beforeEach(beforeEachRealWithSession);

    it('navigates to the create-listing page and fills title/description/price by VALUE, never by selector interpolation', async () => {
      const result = await createListing(buildListingInput());

      expect(fakePage.goto).toHaveBeenCalledWith('https://www.depop.com/products/create/');
      expect(fakePage.fill).toHaveBeenCalledWith('[data-testid="listing-title-input"]', 'Test Jacket');
      expect(fakePage.fill).toHaveBeenCalledWith(
        '[data-testid="listing-description-input"]',
        'Brand: Acme\nSize: M\nColor: Blue\nCondition: GUC',
      );
      expect(fakePage.fill).toHaveBeenCalledWith('[data-testid="listing-price-input"]', '45.00');

      // Selector strings themselves must be the static literal -- the
      // tenant's title/description text must never be interpolated into a
      // selector string (spec requirement).
      for (const call of fakePage.fill.mock.calls) {
        expect(call[0]).not.toContain('Test Jacket');
        expect(call[0].startsWith('[data-testid="')).toBe(true);
      }
      expect(result).toEqual({ externalListingId: EXTERNAL_LISTING_ID });
    });

    it('fills clothing category fields (brand/size/color) by value and never checks the fallback "other" category', async () => {
      await createListing(buildListingInput());

      expectClothingFills(fakePage, 'Blue');
      expect(fakePage.check).not.toHaveBeenCalled();
    });

    itSkipsColorWhenNull(subject);
  });
});
