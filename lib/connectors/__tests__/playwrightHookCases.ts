import { it, expect, vi } from 'vitest';
import type { Mock } from 'vitest';
import { DEFAULT_TENANT_ID } from '@/lib/constants';
import type { HookSubject, PageSubject, Subject, Target } from './playwrightSubject';

// Cases that capture the SessionHooks a connector hands to the mocked session
// layer, then drive those hooks against a fake page.

async function captureHealthHooks(subject: Subject, target: Target = subject.newTarget()) {
  const { validateSessionReadOnly } = subject.mocks;
  validateSessionReadOnly.mockResolvedValue({ healthy: false });
  await subject.connector.checkConnectionHealth(DEFAULT_TENANT_ID, target.connectionId);
  return validateSessionReadOnly.mock.calls[0][2];
}

interface SuspensionCase {
  banner: string;
  /** Extra assertion on the recorded reason. */
  checkReason?: (reason: unknown) => void;
}

export function itRecordsOneSuspensionSignal(subject: HookSubject, { banner, checkReason }: SuspensionCase) {
  it('records exactly one suspension signal, with a scrubbed reason, when the session hooks see a suspension-shaped page', async () => {
    const target = subject.newTarget();
    const hooks = await captureHealthHooks(subject, target);
    const page = subject.makeFakePage({ content: async () => banner });

    await hooks.validateSession(page);

    const signal = subject.mocks.recordSuspensionSignal;
    expect(signal).toHaveBeenCalledTimes(1);
    const [tenantId, connId, reason, toStatus] = signal.mock.calls[0];
    expect(tenantId).toBe(DEFAULT_TENANT_ID);
    expect(connId).toBe(target.connectionId);
    expect(typeof reason).toBe('string');
    checkReason?.(reason);
    expect(toStatus).toBe('suspended');
  });
}

export function itIgnoresTransientFailures(subject: HookSubject, name: string) {
  it(name, async () => {
    const hooks = await captureHealthHooks(subject);

    // Case 1: page.content() itself throws (e.g. a navigation timeout).
    const timeoutPage = subject.makeFakePage({
      content: async () => {
        throw new Error('Timeout 30000ms exceeded.');
      },
    });
    await hooks.validateSession(timeoutPage);

    // Case 2: page.content() resolves, but to unrelated/ambiguous text.
    const genericPage = subject.makeFakePage({ content: async () => '<html>Something went wrong</html>' });
    await hooks.validateSession(genericPage);

    expect(subject.mocks.recordSuspensionSignal).not.toHaveBeenCalled();
  });
}

export function itScrubsWithEmptySecrets(
  subject: PageSubject,
  { banner, scrubSecrets, name }: { banner: string; scrubSecrets: Mock; name?: string },
) {
  it(name ?? 'calls scrubSecrets(reason, []) -- never a non-empty secrets array', async () => {
    const hooks = await captureHealthHooks(subject);

    const page = subject.makeFakePage({ content: async () => banner });
    await hooks.validateSession(page);

    expect(scrubSecrets).toHaveBeenCalledWith(expect.any(String), []);
  });
}

export function itChecksAuthSelector(subject: PageSubject, selector: string, name: string) {
  it(name, async () => {
    const hooks = await captureHealthHooks(subject);

    // isVisible only returns true for the exact selector, so a source change
    // that passes any other string reports false.
    const page = subject.makeFakePage({ isVisible: vi.fn(async (asked: string) => asked === selector) });

    const authenticated = await hooks.validateSession(page);
    expect(authenticated).toBe(true);
  });

  it('catches an isVisible rejection and treats the session as unauthenticated rather than throwing', async () => {
    const hooks = await captureHealthHooks(subject);

    const page = subject.makeFakePage({ isVisible: vi.fn().mockRejectedValue(new Error('closed page')) });

    await expect(hooks.validateSession(page)).resolves.toBe(false);
  });
}

interface LoginCase {
  name: string;
  loginUrl: string;
  navSelector: string;
}

export function itPerformsLogin(subject: PageSubject, { name, loginUrl, navSelector }: LoginCase) {
  it(name, async () => {
    subject.wireRealSession(subject.makeFakePage());
    // A real call makes the connector build the hooks object. withSession is
    // mocked, so performLogin is invoked here directly.
    await subject.connector.createListing(subject.newTarget().input);
    const hooks = subject.mocks.withSession.mock.calls[0][3];

    const loginPage = subject.makeFakePage();
    await hooks.performLogin(loginPage, 'super-secret-password');

    expect(loginPage.goto).toHaveBeenCalledWith(loginUrl);
    expect(loginPage.fill).toHaveBeenCalledWith('[data-testid="login-form-password-input"]', 'super-secret-password');
    expect(loginPage.click).toHaveBeenCalledWith('[data-testid="login-form-submit-button"]');
    expect(loginPage.waitForSelector).toHaveBeenCalledWith(navSelector, { timeout: 15000 });
  });
}
