// Registers the shared mocks: must stay the first import.
import './apiConnectorMocks';
import { vi, beforeEach } from 'vitest';
import { getDecryptedCredential, recordSuspensionSignal } from '@/lib/connections';
import { getFreshAccessToken } from '../apiCredential';
import { apiFetch } from '../apiFetch';

export const FAKE_SECRET_TOKEN = 'sekrit-access-token-xyz789';

beforeEach(() => {
  vi.mocked(getDecryptedCredential).mockReset();
  vi.mocked(recordSuspensionSignal).mockReset();
  vi.mocked(getFreshAccessToken).mockReset();
  vi.mocked(apiFetch).mockReset();

  process.env.ETSY_API_KEY = 'test-etsy-api-key';
  process.env.ETSY_SHARED_SECRET = 'test-etsy-shared-secret';

  vi.mocked(getDecryptedCredential).mockReturnValue({ shopId: 'shop-123' });
  vi.mocked(getFreshAccessToken).mockResolvedValue(FAKE_SECRET_TOKEN);
});

export { CONNECTION_ID, TENANT_ID, baseInput } from './apiConnectorMocks';
