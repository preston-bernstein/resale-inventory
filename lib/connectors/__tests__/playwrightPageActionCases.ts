import { it, expect, vi, describe } from 'vitest';
import { DEFAULT_TENANT_ID } from '@/lib/constants';
import type { FakePage, PageSubject } from './playwrightSubject';

// Update, mark-sold and delist cases that run the real action callbacks
// against a fake page (grailed, swappa, vinted).

export interface ActionPages {
  /** What the platform calls a listing in test names. */
  noun: 'listing' | 'item';
  missingId: string;
  editUrl: (id: string) => string;
  detailUrl: (id: string) => string;
  notFoundSelector: string;
  /** Prefix of the title, price and save test ids. */
  form: 'listing' | 'upload';
  /** Prefix of the mark-as-sold and delist test ids. */
  detail: 'listing' | 'item';
}

function missingPage(subject: PageSubject, notFoundSelector: string): FakePage {
  const page = subject.makeFakePage({
    isVisible: vi.fn(async (selector: string) => selector === notFoundSelector),
  });
  subject.wireRealSession(page);
  return page;
}

function presentPage(subject: PageSubject): FakePage {
  const page = subject.makeFakePage();
  subject.wireRealSession(page);
  return page;
}

export function itReturnsNotFoundOnUpdate(subject: PageSubject, pages: ActionPages, name: string) {
  it(name, async () => {
    const page = missingPage(subject, pages.notFoundSelector);
    const { connectionId } = subject.newTarget();

    const result = await subject.connector.updateListing(pages.missingId, DEFAULT_TENANT_ID, connectionId, {
      title: 'New title',
    });

    expect(page.goto).toHaveBeenCalledWith(pages.editUrl(pages.missingId));
    expect(result).toEqual({ ok: false, reason: 'not_found' });
    expect(page.fill).not.toHaveBeenCalled();
    expect(page.click).not.toHaveBeenCalled();
  });
}

export function itFillsOnlyPatchedFields(subject: PageSubject, { noun, form }: ActionPages) {
  it(`fills only the patched fields by VALUE and saves when the ${noun} exists, filling nothing for an empty patch`, async () => {
    const page = presentPage(subject);
    const { listingId, connectionId } = subject.newTarget();
    const update = (patch: { title?: string; priceCents?: number }) =>
      subject.connector.updateListing(listingId, DEFAULT_TENANT_ID, connectionId, patch);

    const emptyPatchResult = await update({});
    expect(page.fill).not.toHaveBeenCalled();
    expect(page.click).toHaveBeenCalledWith(`[data-testid="${form}-save-button"]`);
    expect(emptyPatchResult).toEqual({ ok: true });

    page.fill.mockClear();
    await update({ title: 'Updated Title' });
    expect(page.fill).toHaveBeenCalledWith(`[data-testid="${form}-title-input"]`, 'Updated Title');
    expect(page.fill).not.toHaveBeenCalledWith(`[data-testid="${form}-price-input"]`, expect.anything());

    page.fill.mockClear();
    await update({ priceCents: 999 });
    expect(page.fill).toHaveBeenCalledWith(`[data-testid="${form}-price-input"]`, '9.99');
  });
}

export function itClicksMarkSoldOnlyWhenFound(subject: PageSubject, pages: ActionPages) {
  it(`markSold navigates to the ${pages.noun} detail page, skips clicking when not found, clicks mark-as-sold when found`, async () => {
    const { listingId, connectionId } = subject.newTarget();
    const notFoundPage = missingPage(subject, pages.notFoundSelector);
    const notFoundResult = await subject.connector.markSold(listingId, DEFAULT_TENANT_ID, connectionId);
    expect(notFoundPage.goto).toHaveBeenCalledWith(pages.detailUrl(listingId));
    expect(notFoundResult).toEqual({ ok: false, reason: 'not_found' });
    expect(notFoundPage.click).not.toHaveBeenCalled();

    const foundPage = presentPage(subject);
    const foundResult = await subject.connector.markSold(listingId, DEFAULT_TENANT_ID, connectionId);
    expect(foundPage.click).toHaveBeenCalledWith(`[data-testid="${pages.detail}-mark-as-sold-button"]`);
    expect(foundResult).toEqual({ ok: true });
  });
}

export function itClicksDelistOnlyWhenFound(subject: PageSubject, pages: ActionPages) {
  it(`delist navigates to the ${pages.noun} detail page, skips clicking when not found, clicks delist when found`, async () => {
    const { listingId, connectionId } = subject.newTarget();
    const notFoundPage = missingPage(subject, pages.notFoundSelector);
    const notFoundResult = await subject.connector.delist(listingId, DEFAULT_TENANT_ID, connectionId);
    expect(notFoundResult).toEqual({ ok: false, reason: 'not_found' });
    expect(notFoundPage.click).not.toHaveBeenCalled();

    const foundPage = presentPage(subject);
    const foundResult = await subject.connector.delist(listingId, DEFAULT_TENANT_ID, connectionId);
    expect(foundPage.click).toHaveBeenCalledWith(`[data-testid="${pages.detail}-delist-button"]`);
    expect(foundResult).toEqual({ ok: true });
  });
}

function itTreatsDelistRejectionAsFound(subject: PageSubject) {
  it('catches an isVisible rejection in isItemNotFound and treats the listing as found rather than throwing', async () => {
    const page = subject.makeFakePage({ isVisible: vi.fn().mockRejectedValue(new Error('closed page')) });
    subject.wireRealSession(page);
    const { listingId, connectionId } = subject.newTarget();

    const result = await subject.connector.delist(listingId, DEFAULT_TENANT_ID, connectionId);

    expect(result).toEqual({ ok: true });
  });
}

/** The update and mark-sold/delist blocks shared by grailed and swappa. */
export function describeListingPageActions(subject: PageSubject, pages: ActionPages) {
  describe('updateListingAction (real callback invoked via a wired withSession)', () => {
    itReturnsNotFoundOnUpdate(
      subject,
      pages,
      'navigates to the listing edit page and returns not_found without filling/clicking anything when missing',
    );
    itFillsOnlyPatchedFields(subject, pages);
  });

  describe('markSoldAction / delistAction (real callback invoked via a wired withSession)', () => {
    itClicksMarkSoldOnlyWhenFound(subject, pages);
    itClicksDelistOnlyWhenFound(subject, pages);
    itTreatsDelistRejectionAsFound(subject);
  });
}
