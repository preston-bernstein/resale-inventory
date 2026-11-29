import { vi } from 'vitest';
import type { Mock } from 'vitest';
import { enforcePacing } from '@/lib/connectors/pacing';

// Mocks the pacing gate for the Playwright connector suites, so they never
// exercise the real rate-limit bucket (that is pacing.test.ts's job).
vi.mock('@/lib/connectors/pacing', () => ({
  enforcePacing: vi.fn(),
}));

export const mockEnforcePacing = enforcePacing as unknown as Mock;
