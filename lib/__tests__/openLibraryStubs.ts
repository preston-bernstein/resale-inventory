import { expect, vi } from 'vitest';

/** A fetch Response whose body streams `chunks` in order. */
export function streamedResponse(chunks: Uint8Array[], ok = true): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
  return { ok, body: stream } as unknown as Response;
}

export function textResponse(text: string, ok = true): Response {
  return streamedResponse([new TextEncoder().encode(text)], ok);
}

/** Make the stubbed global fetch resolve with `payload` as a streamed JSON body. */
export function stubFetchJson(payload: unknown) {
  vi.mocked(fetch).mockResolvedValue(textResponse(JSON.stringify(payload)));
}

/** An Open Library payload holding one book keyed by `isbn`. */
export function openLibraryBook(isbn: string, title: string, author: string, publisher: string) {
  return {
    [`ISBN:${isbn}`]: {
      title,
      authors: [{ name: author }],
      publishers: [{ name: publisher }],
    },
  };
}

/** Assert that `lookup` rejected the input before any network call. */
export async function expectInvalidWithoutFetch(lookup: Promise<unknown>) {
  expect(await lookup).toEqual({ status: 'invalid' });
  expect(vi.mocked(fetch)).not.toHaveBeenCalled();
}
