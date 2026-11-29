import { useState } from 'react';
import { validateIsbnChecksum } from '@/lib/isbn';

/** The user-facing message for a checksum-invalid ISBN, or null when the ISBN is valid. */
function isbnErrorMessage(isbn: string): string | null {
  const result = validateIsbnChecksum(isbn);
  if (result.valid) return null;
  return result.reason === 'shape'
    ? 'Invalid ISBN format.'
    : "ISBN checksum doesn't match — check the last digit.";
}

export interface IsbnMatch {
  title: string;
  author: string;
  publisher: string;
}

/** Looks a checksum-valid ISBN up and returns the message to show. */
async function fetchMatch(isbn: string, onFound: (match: IsbnMatch) => void): Promise<string> {
  try {
    const res = await fetch(`/api/isbn/${encodeURIComponent(isbn)}`);
    if (!res.ok) return 'Not found — enter manually.';
    const data = await res.json();
    onFound({ title: data.title ?? '', author: data.author ?? '', publisher: data.publisher ?? '' });
    return 'ISBN found — fields pre-filled.';
  } catch (err) {
    console.error('ISBN lookup failed:', err);
    return 'Lookup failed — enter manually.';
  }
}

export function useIsbnLookup(isbn: string, onFound: (match: IsbnMatch) => void) {
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [checksumError, setChecksumError] = useState('');

  async function lookup() {
    const trimmed = isbn.trim();
    if (!trimmed) return;

    const invalid = isbnErrorMessage(trimmed);
    if (invalid) {
      setMessage('');
      setChecksumError(invalid);
      return;
    }
    setChecksumError('');

    setLoading(true);
    setMessage('');
    try {
      setMessage(await fetchMatch(trimmed, onFound));
    } finally {
      setLoading(false);
    }
  }

  /**
   * Enter-to-submit from within the ISBN field fires the form's submit
   * event directly, without a blur — bypassing lookup()'s checksum check
   * entirely. The form re-checks here so a checksum-invalid ISBN can never
   * reach the server this way (where a 422's `fields: ['isbn']` array
   * wouldn't render through fieldErrors, an object keyed by field name).
   */
  function rejectInvalid(): boolean {
    const trimmed = isbn.trim();
    const invalid = trimmed ? isbnErrorMessage(trimmed) : null;
    if (invalid) setChecksumError(invalid);
    return invalid !== null;
  }

  return { message, loading, checksumError, lookup, rejectInvalid };
}
