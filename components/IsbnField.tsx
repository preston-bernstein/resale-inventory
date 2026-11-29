import { BOOK_ANCHORS } from '@/lib/tourAnchors';
import { FieldError } from './FieldError';
import { INLINE_CONTROL_CLASS, LABEL_CLASS, TextInput } from './formFields';

interface IsbnFieldProps {
  value: string;
  onChange: (value: string) => void;
  onLookup: () => Promise<void>;
  loading: boolean;
  message: string;
  error: string | undefined;
}

function LookupMessage({ message }: { message: string }) {
  if (!message) return null;
  const failed = message.startsWith('Not') || message.startsWith('Lookup');
  return (
    <p className={`text-xs mt-1 ${failed ? 'text-amber-600 dark:text-amber-400' : 'text-green-700 dark:text-green-400'}`}>
      {message}
    </p>
  );
}

export function IsbnField({ value, onChange, onLookup, loading, message, error }: IsbnFieldProps) {
  return (
    <div data-tour={BOOK_ANCHORS.isbn}>
      <label className={LABEL_CLASS}>ISBN</label>
      <div className="flex gap-2">
        <TextInput
          value={value}
          onValueChange={onChange}
          onBlur={() => { void onLookup(); }}
          placeholder="e.g. 9780735224292"
          className={INLINE_CONTROL_CLASS}
        />
        <button
          type="button"
          onClick={() => { void onLookup(); }}
          disabled={loading}
          className="border border-gray-300 dark:border-gray-700 rounded px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50"
        >
          {loading ? 'Looking up…' : 'Look up'}
        </button>
      </div>
      <LookupMessage message={message} />
      <FieldError message={error} />
    </div>
  );
}
