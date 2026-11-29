import { useCallback, useState } from 'react';

/**
 * One state object for a form's fields. `update` is stable, so effects can
 * depend on it, and it keeps the previous object when nothing changes.
 */
export function useFields<T extends object>(initial: T) {
  const [values, setValues] = useState<T>(initial);

  const update = useCallback((patch: Partial<T>) => {
    setValues(prev => {
      const changed = (Object.keys(patch) as (keyof T)[]).some(key => !Object.is(prev[key], patch[key]));
      return changed ? { ...prev, ...patch } : prev;
    });
  }, []);

  /** Change handler for one field. */
  function bind<K extends keyof T>(key: K) {
    return (value: T[K]) => update({ [key]: value } as unknown as Partial<T>);
  }

  return { values, update, bind };
}
