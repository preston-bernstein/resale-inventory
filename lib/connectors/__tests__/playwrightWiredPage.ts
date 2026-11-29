import { mockWithSession } from './playwrightConnectorFixtures';
import { wireSessionTo } from './playwrightListingBuilders';
import type { FakePage } from './playwrightSubject';

/** The page the latest wireNewPage call wired into withSession. */
export let fakePage: FakePage;

/** Builds a fresh page and wires withSession to run action callbacks against it. */
export function wireNewPage(makeFakePage: () => FakePage): FakePage {
  fakePage = makeFakePage();
  wireSessionTo(mockWithSession, fakePage);
  return fakePage;
}
