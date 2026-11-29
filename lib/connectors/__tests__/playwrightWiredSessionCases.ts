import { it, expect, vi, describe, beforeEach } from 'vitest';
import { DEFAULT_TENANT_ID } from '@/lib/constants';
import type { BookDetails } from '@/lib/types';
import type { ListingInput } from '@/lib/connectors/types';
import type { FakePage, Subject, WiredSubject } from './playwrightSubject';

// Cases for the suites that wire one shared fake page into withSession before
// each test (depop, poshmark).

export function itFallsBackWhenBrandAndSizeMissing(subject: WiredSubject) {
  it('falls back to an empty string (never crashes) when brand/size_label are missing at runtime despite the type contract requiring them', async () => {
    // fillCategoryFields defends with `?? ''` against a caller that breaks the
    // type contract at runtime. The unsafe cast forces that path.
    const { input } = subject.newTarget();
    input.details = { ...input.details, brand: null, size_label: null } as unknown as ListingInput['details'];

    await subject.connector.createListing(input);

    expect(subject.page().fill).toHaveBeenCalledWith('[data-testid="listing-brand-input"]', '');
    expect(subject.page().fill).toHaveBeenCalledWith('[data-testid="listing-size-input"]', '');
  });
}

export function itOmitsNullBookLines(subject: WiredSubject, buildBook: () => ListingInput) {
  it('omits null book-detail lines from the description via filter(Boolean), producing no blank lines', async () => {
    const input = buildBook();
    input.details = { ...(input.details as BookDetails), isbn: null, publisher: null };

    await subject.connector.createListing(input);

    expect(subject.page().fill).toHaveBeenCalledWith(
      '[data-testid="listing-description-input"]',
      'By Jane Author\nCondition: Good',
    );
  });
}

function unsortedPhotos() {
  return [
    { id: 'p2', path: '/tmp/2.jpg', sort_order: 2 },
    { id: 'p1', path: '/tmp/1.jpg', sort_order: 1 },
  ];
}

async function createWithPhotos(subject: WiredSubject, photos: ListingInput['photos']) {
  const { input } = subject.newTarget();
  input.photos = photos;
  await subject.connector.createListing(input);
}

function expectSortedUpload(page: FakePage) {
  expect(page.setInputFiles).toHaveBeenCalledWith('[data-testid="listing-photo-upload-input"]', [
    '/tmp/1.jpg',
    '/tmp/2.jpg',
  ]);
}

export function itHandlesPhotoUploads(subject: WiredSubject) {
  it("does not mutate the caller's original photos array in place (sorts a defensive .slice() copy)", async () => {
    const originalOrder = unsortedPhotos();

    await createWithPhotos(subject, originalOrder);

    expect(originalOrder.map((p) => p.id)).toEqual(['p2', 'p1']);
    expectSortedUpload(subject.page());
  });

  it('uploads photos sorted by sort_order via setInputFiles (value-based, never a dynamic selector)', async () => {
    await createWithPhotos(subject, unsortedPhotos());

    expectSortedUpload(subject.page());
  });

  it('skips setInputFiles entirely when there are no photos', async () => {
    await createWithPhotos(subject, []);

    expect(subject.page().setInputFiles).not.toHaveBeenCalled();
  });
}

export function itSkipsColorWhenNull(subject: WiredSubject) {
  it('skips the color fill entirely (never calls it, even with a falsy value) when color is null, and omits it from the description with no blank line', async () => {
    const { input } = subject.newTarget();
    input.details = { ...input.details, color: null } as ListingInput['details'];

    await subject.connector.createListing(input);

    // expect.anything() rejects null/undefined and would pass even if
    // fill(selector, null) ran, so assert the selector was never invoked.
    const { fill } = subject.page();
    expect(fill.mock.calls.some((call) => call[0] === '[data-testid="listing-color-input"]')).toBe(false);
    expect(fill).toHaveBeenCalledWith(
      '[data-testid="listing-description-input"]',
      'Brand: Acme\nSize: M\nCondition: GUC',
    );
  });
}

async function updateWith(
  subject: WiredSubject,
  isVisible: boolean,
  patch: { title?: string; priceCents?: number },
) {
  subject.page().isVisible = vi.fn().mockResolvedValue(isVisible);
  const { listingId, connectionId } = subject.newTarget();
  return subject.connector.updateListing(listingId, DEFAULT_TENANT_ID, connectionId, patch);
}

function expectNeverFilled(page: FakePage, selector: string) {
  expect(page.fill.mock.calls.some((call) => call[0] === selector)).toBe(false);
}

function itReturnsNotFoundForHiddenListing(subject: WiredSubject, name: string, notFoundSelector: string) {
  it(name, async () => {
    const result = await updateWith(subject, true, { title: 'X' });

    expect(result).toEqual({ ok: false, reason: 'not_found' });
    expect(subject.page().isVisible).toHaveBeenCalledWith(notFoundSelector);
    expect(subject.page().fill).not.toHaveBeenCalled();
    expect(subject.page().click).not.toHaveBeenCalled();
  });
}

function itFillsSinglePatchedField(subject: WiredSubject) {
  it('fills only title by value when patch has title but not priceCents (price selector never invoked at all)', async () => {
    await updateWith(subject, false, { title: 'Updated Title' });

    expect(subject.page().fill).toHaveBeenCalledWith('[data-testid="listing-title-input"]', 'Updated Title');
    expectNeverFilled(subject.page(), '[data-testid="listing-price-input"]');
  });

  it('fills only price by value (formatted dollars) when patch has priceCents but not title (title selector never invoked at all)', async () => {
    await updateWith(subject, false, { priceCents: 999 });

    expect(subject.page().fill).toHaveBeenCalledWith('[data-testid="listing-price-input"]', '9.99');
    expectNeverFilled(subject.page(), '[data-testid="listing-title-input"]');
  });
}

function itSavesEmptyOrUncheckablePatch(subject: WiredSubject) {
  it('clicks save and returns ok:true, never calling fill at all, when patch is empty', async () => {
    const result = await updateWith(subject, false, {});

    expect(subject.page().fill).not.toHaveBeenCalled();
    expect(subject.page().click).toHaveBeenCalledWith('[data-testid="listing-save-button"]');
    expect(result).toEqual({ ok: true });
  });

  it('treats a thrown isVisible check (e.g. closed page) as item-found, not not_found -- proceeds to fill/click without crashing', async () => {
    const { listingId, connectionId } = subject.newTarget();
    subject.page().isVisible = vi.fn().mockRejectedValue(new Error('closed page'));

    const result = await subject.connector.updateListing(listingId, DEFAULT_TENANT_ID, connectionId, { title: 'X' });

    expect(subject.page().fill).toHaveBeenCalledWith('[data-testid="listing-title-input"]', 'X');
    expect(subject.page().click).toHaveBeenCalledWith('[data-testid="listing-save-button"]');
    expect(result).toEqual({ ok: true });
  });
}

export function itRunsWiredUpdates(
  subject: WiredSubject,
  { notFoundName, notFoundSelector }: { notFoundName: string; notFoundSelector: string },
) {
  itReturnsNotFoundForHiddenListing(subject, notFoundName, notFoundSelector);
  itFillsSinglePatchedField(subject);
  itSavesEmptyOrUncheckablePatch(subject);
}

interface DetailCase {
  detailUrl: (id: string) => string;
  /** Wires a fresh page into withSession and returns it. */
  wirePage: () => FakePage;
}

export function describeWiredMarkSold(subject: Subject, { detailUrl, wirePage }: DetailCase) {
  describe('markSoldAction (real withSession callback invoked)', () => {
    let fakePage: FakePage;

    beforeEach(() => {
      fakePage = wirePage();
    });

    const markSold = (visible: boolean) => {
      fakePage.isVisible = vi.fn().mockResolvedValue(visible);
      const target = subject.newTarget();
      return {
        target,
        result: subject.connector.markSold(target.listingId, DEFAULT_TENANT_ID, target.connectionId),
      };
    };

    it('navigates to the listing detail page and clicks mark-as-sold when found', async () => {
      const { target, result } = markSold(false);
      await expect(result).resolves.toEqual({ ok: true });

      expect(fakePage.goto).toHaveBeenCalledWith(detailUrl(target.listingId));
      expect(fakePage.click).toHaveBeenCalledWith('[data-testid="listing-mark-as-sold-button"]');
    });

    it('returns not_found and never clicks mark-as-sold when the listing is missing', async () => {
      await expect(markSold(true).result).resolves.toEqual({ ok: false, reason: 'not_found' });

      expect(fakePage.click).not.toHaveBeenCalled();
    });
  });
}

interface WiredLoginCase {
  loginUrl: string;
  navSelector: string;
  /** What the platform calls its signed-in chrome in test names. */
  chrome: string;
  makeFakePage: (overrides?: { isVisible?: (selector: string) => Promise<boolean> }) => FakePage;
}

async function captureCreateHooks(subject: Subject) {
  const { input, listingId } = subject.newTarget();
  subject.mocks.withSession.mockResolvedValueOnce({ externalListingId: listingId });
  await subject.connector.createListing(input);
  return subject.mocks.withSession.mock.calls[0][3];
}

function itLogsInByValue(subject: Subject, { loginUrl, navSelector, makeFakePage }: WiredLoginCase) {
  it('performLogin navigates, fills the credential by VALUE (never interpolated into a selector), clicks submit, and waits for authenticated chrome', async () => {
    const hooks = await captureCreateHooks(subject);
    const page = makeFakePage();
    await hooks.performLogin(page, 'super-secret-password');

    expect(page.goto).toHaveBeenCalledWith(loginUrl);
    expect(page.fill).toHaveBeenCalledWith('[data-testid="login-form-password-input"]', 'super-secret-password');
    expect(page.click).toHaveBeenCalledWith('[data-testid="login-form-submit-button"]');
    expect(page.waitForSelector).toHaveBeenCalledWith(navSelector, { timeout: 15000 });

    for (const call of page.fill.mock.calls) {
      expect(call[0]).not.toContain('super-secret-password');
    }
  });
}

export function itLogsInAndValidatesSession(subject: Subject, login: WiredLoginCase) {
  const { chrome, navSelector, makeFakePage } = login;
  itLogsInByValue(subject, login);

  it(`validateSession returns true when the ${chrome} nav chrome is visible, false otherwise`, async () => {
    const hooks = await captureCreateHooks(subject);

    const authedPage = makeFakePage({ isVisible: vi.fn().mockResolvedValue(true) });
    await expect(hooks.validateSession(authedPage)).resolves.toBe(true);
    expect(authedPage.isVisible).toHaveBeenCalledWith(navSelector);

    const unauthedPage = makeFakePage({ isVisible: vi.fn().mockResolvedValue(false) });
    await expect(hooks.validateSession(unauthedPage)).resolves.toBe(false);
  });

  it('validateSession treats a thrown isVisible check as not-authenticated, never throwing', async () => {
    const hooks = await captureCreateHooks(subject);
    const brokenPage = makeFakePage({ isVisible: vi.fn().mockRejectedValue(new Error('closed page')) });

    await expect(hooks.validateSession(brokenPage)).resolves.toBe(false);
  });
}

export function itWiresExportedConnector(subject: Subject, wired: Subject['connector']) {
  it('wires the exported Connector object to the real implementations (not an empty stub)', async () => {
    const { mocks } = subject;
    const { listingId, connectionId } = subject.newTarget();
    mocks.validateSessionReadOnly.mockResolvedValue({ healthy: true });

    const result = await wired.checkConnectionHealth(DEFAULT_TENANT_ID, connectionId);

    expect(result).toEqual({ healthy: true });
    expect(mocks.validateSessionReadOnly).toHaveBeenCalledTimes(1);

    mocks.withSession.mockResolvedValueOnce({ ok: true });
    const delistResult = await wired.delist(listingId, DEFAULT_TENANT_ID, connectionId);
    expect(delistResult).toEqual({ ok: true });
  });
}
