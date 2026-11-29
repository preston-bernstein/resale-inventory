import { it, expect, describe } from 'vitest';
import { DEFAULT_TENANT_ID } from '@/lib/constants';
import { ConnectorRateLimitedError, UnsupportedCategoryError, type Connector } from '@/lib/connectors/types';
import { buildElectronicsInput } from './playwrightListingBuilders';
import type { Subject, Target } from './playwrightSubject';

// Cases about how a connector reaches the shared session layer: pacing,
// delegation, result mapping and the read-only health check.

type Call = (subject: Subject, target: Target) => Promise<unknown>;

const MUTATIONS: Record<'createListing' | 'updateListing' | 'markSold' | 'delist', Call> = {
  createListing: ({ connector }, { input }) => connector.createListing(input),
  updateListing: ({ connector }, t) =>
    connector.updateListing(t.listingId, DEFAULT_TENANT_ID, t.connectionId, { title: 'New title' }),
  markSold: ({ connector }, t) => connector.markSold(t.listingId, DEFAULT_TENANT_ID, t.connectionId),
  delist: ({ connector }, t) => connector.delist(t.listingId, DEFAULT_TENANT_ID, t.connectionId),
};

function pacingMock({ platform, mocks }: Subject) {
  if (!mocks.enforcePacing) throw new Error(`${platform} has no pacing mock`);
  return mocks.enforcePacing;
}

function itPropagatesPacedOut(subject: Subject, method: keyof typeof MUTATIONS) {
  it(`${method} propagates ConnectorRateLimitedError and never calls withSession when paced out`, async () => {
    const target = subject.newTarget();
    pacingMock(subject).mockImplementation(() => {
      throw new ConnectorRateLimitedError(subject.platform as never, target.connectionId);
    });

    await expect(MUTATIONS[method](subject, target)).rejects.toBeInstanceOf(ConnectorRateLimitedError);
    expect(subject.mocks.withSession).not.toHaveBeenCalled();
  });
}

async function expectPacedBeforeEveryMutation(subject: Subject) {
  const { connector, mocks, platform } = subject;
  const { input, listingId, connectionId } = subject.newTarget();
  const pacing = pacingMock(subject);
  mocks.withSession.mockResolvedValue({ ok: true, externalListingId: listingId });

  await connector.createListing(input);
  expect(pacing).toHaveBeenCalledWith(platform, connectionId);

  pacing.mockClear();
  await connector.updateListing(listingId, DEFAULT_TENANT_ID, connectionId, {});
  expect(pacing).toHaveBeenCalledWith(platform, connectionId);

  pacing.mockClear();
  await connector.markSold(listingId, DEFAULT_TENANT_ID, connectionId);
  expect(pacing).toHaveBeenCalledWith(platform, connectionId);

  pacing.mockClear();
  await connector.delist(listingId, DEFAULT_TENANT_ID, connectionId);
  expect(pacing).toHaveBeenCalledWith(platform, connectionId);
}

export function itGatesEveryMutationOnPacing(subject: Subject) {
  itPropagatesPacedOut(subject, 'createListing');
  itPropagatesPacedOut(subject, 'updateListing');
  itPropagatesPacedOut(subject, 'markSold');
  itPropagatesPacedOut(subject, 'delist');

  it('calls enforcePacing with the platform and connectionId before withSession, for every mutating method', async () => {
    await expectPacedBeforeEveryMutation(subject);
  });
}

export function itDelegatesEachMutationOnce(
  subject: Subject,
  name = 'createListing/updateListing/markSold/delist each call the mocked withSession exactly once, never driving Playwright directly',
) {
  it(name, async () => {
    const target = subject.newTarget();
    const { withSession } = subject.mocks;
    withSession.mockResolvedValueOnce({ externalListingId: target.listingId });
    await MUTATIONS.createListing(subject, target);
    expect(withSession).toHaveBeenCalledTimes(1);

    for (const method of ['updateListing', 'markSold', 'delist'] as const) {
      withSession.mockClear();
      withSession.mockResolvedValueOnce({ ok: true });
      await MUTATIONS[method](subject, target);
      expect(withSession).toHaveBeenCalledTimes(1);
    }
  });
}

export function itSurfacesDryRunPlaceholder(subject: Subject, name: string) {
  it(name, async () => {
    const { input, connectionId } = subject.newTarget();
    const dryRunResult = { dryRun: true, platform: subject.platform, connectionId };
    subject.mocks.withSession.mockResolvedValueOnce(dryRunResult);

    const result = await subject.connector.createListing(input);

    expect(result).toBe(dryRunResult);
    expect(subject.mocks.withSession).toHaveBeenCalledTimes(1);
  });
}

export function itMapsNotFound(subject: Subject) {
  for (const method of ['updateListing', 'markSold', 'delist'] as const) {
    it(`${method} returns { ok: false, reason: "not_found" } when withSession resolves that way`, async () => {
      subject.mocks.withSession.mockResolvedValue({ ok: false, reason: 'not_found' });

      const result = await MUTATIONS[method](subject, subject.newTarget());

      expect(result).toEqual({ ok: false, reason: 'not_found' });
    });
  }
}

export function itChecksHealthReadOnly(subject: Subject, name: string) {
  it(name, async () => {
    const { mocks, connector } = subject;
    const { connectionId } = subject.newTarget();
    mocks.validateSessionReadOnly.mockResolvedValue({ healthy: true });

    const result = await connector.checkConnectionHealth(DEFAULT_TENANT_ID, connectionId);

    expect(result).toEqual({ healthy: true });
    expect(mocks.validateSessionReadOnly).toHaveBeenCalledTimes(1);
    expect(mocks.validateSessionReadOnly).toHaveBeenCalledWith(DEFAULT_TENANT_ID, connectionId, expect.any(Object));
    expect(mocks.withSession).not.toHaveBeenCalled();
    if (mocks.enforcePacing) expect(mocks.enforcePacing).not.toHaveBeenCalled();
  });
}

export function itExposesAllConnectorMethods(
  wired: Connector,
  implementations: Connector,
  name = 'exposes all 5 Connector methods',
) {
  it(name, () => {
    expect(wired.createListing).toBe(implementations.createListing);
    expect(wired.updateListing).toBe(implementations.updateListing);
    expect(wired.markSold).toBe(implementations.markSold);
    expect(wired.delist).toBe(implementations.delist);
    expect(wired.checkConnectionHealth).toBe(implementations.checkConnectionHealth);
  });
}

function itRejectsElectronics(subject: Subject, name: string) {
  it(name, async () => {
    const { input } = subject.newTarget();
    input.category = 'electronics';
    input.details = buildElectronicsInput(input.connectionId, input.itemId).details;

    await expect(subject.connector.createListing(input)).rejects.toBeInstanceOf(UnsupportedCategoryError);
    expect(subject.mocks.enforcePacing).not.toHaveBeenCalled();
    expect(subject.mocks.withSession).not.toHaveBeenCalled();
  });
}

/** The category, delegation, result-mapping and health blocks shared by depop and vinted. */
export function describeSessionDelegation(subject: Subject, label: string) {
  describe('category support gate -- checked before pacing or withSession', () => {
    itRejectsElectronics(
      subject,
      `createListing throws UnsupportedCategoryError for category "electronics" and never calls enforcePacing or withSession (FR15/AC9) -- ${label} is book/clothing only`,
    );
  });

  describe('delegation to the shared Playwright session harness (dry-run safety)', () => {
    itDelegatesEachMutationOnce(subject);

    itSurfacesDryRunPlaceholder(
      subject,
      "surfaces withSession's dry-run placeholder result as-is from createListing, without inspecting or bypassing it",
    );
  });

  describe('not_found mapping', () => {
    itMapsNotFound(subject);
  });

  describe('checkConnectionHealth', () => {
    itChecksHealthReadOnly(subject, 'calls validateSessionReadOnly and never withSession or enforcePacing');
  });
}
