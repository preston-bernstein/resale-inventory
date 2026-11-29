import type { Mock } from 'vitest';
import type { Connector, ListingInput } from '@/lib/connectors/types';
import type { makeFakePageWith } from './playwrightListingBuilders';

// Types shared by the Playwright connector case files. Each platform suite
// passes its own mocks in, so the case files never register a mock themselves.

export type FakePage = ReturnType<typeof makeFakePageWith>;

type PageFactory = (overrides?: Parameters<typeof makeFakePageWith>[1]) => FakePage;

export interface Target {
  connectionId: string;
  listingId: string;
  input: ListingInput;
}

interface SessionMocks {
  withSession: Mock;
  validateSessionReadOnly: Mock;
  recordSuspensionSignal: Mock;
  /** Absent for a platform that paces through the database instead. */
  enforcePacing?: Mock;
}

export interface Subject {
  platform: string;
  connector: Connector;
  mocks: SessionMocks;
  /** Ids and a listing input for one test. May seed database rows. */
  newTarget: () => Target;
}

/** A subject whose tests also drive a fake page through a wired withSession. */
/** What the hook cases need: a subject that can build fake pages. */
export interface HookSubject extends Subject {
  makeFakePage: PageFactory;
}

export interface PageSubject extends HookSubject {
  wireRealSession: (page: FakePage) => void;
}

/** A subject for the suites that wire one shared fake page into withSession. */
export interface WiredSubject extends Subject {
  makeFakePage: PageFactory;
  /** The page the current beforeEach hook wired in. */
  page: () => FakePage;
}
