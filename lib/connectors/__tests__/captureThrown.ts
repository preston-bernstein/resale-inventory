/** Run `run` and return what it rejected with, or undefined if it resolved. */
export async function captureThrown(run: () => unknown): Promise<unknown> {
  try {
    await run();
  } catch (err) {
    return err;
  }
  return undefined;
}
