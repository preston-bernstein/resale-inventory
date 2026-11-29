import { useEffect, useRef, useState } from 'react';
import { fetchFieldSuggestions } from '@/lib/suggestions';
import { useFields } from './useFields';
import { INITIAL_CLOTHING_VALUES, suggestTitle, waistInseamLabel } from './clothingForm';

// Autocomplete suggestion list for size — re-fetched whenever brand
// changes, since sizes aren't standardized across brands (FR9) and a
// brand-scoped list is far more useful than a flat one. Color/material/
// gender_department suggestions are fetched internally by VocabCombobox.
function useBrandSizeOptions(brand: string): string[] {
  const [sizeOptions, setSizeOptions] = useState<string[]>([]);

  // Debounced brand-scoped size lookup — fires ~400ms after the operator
  // stops typing a brand, not on every keystroke.
  const brandDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (brandDebounce.current) clearTimeout(brandDebounce.current);
    if (!brand.trim()) {
      setSizeOptions([]);
      return;
    }
    brandDebounce.current = setTimeout(() => {
      void fetchFieldSuggestions('size_label', { brand: brand.trim() }).then(setSizeOptions);
    }, 400);
    return () => {
      if (brandDebounce.current) clearTimeout(brandDebounce.current);
    };
  }, [brand]);

  return sizeOptions;
}

export function useClothingForm() {
  const fields = useFields(INITIAL_CLOTHING_VALUES);
  const { values, update } = fields;
  const { brand, color, sizeLabel, titleTouched, sizeSystem, waist, inseam } = values;

  const sizeOptions = useBrandSizeOptions(brand);

  // Keep the title suggestion in sync with brand/color/size until the
  // operator edits the title field directly — once touched, their edit
  // always wins and we stop overwriting it.
  useEffect(() => {
    if (!titleTouched) {
      update({ title: suggestTitle(brand, color, sizeLabel) });
    }
  }, [brand, color, sizeLabel, titleTouched, update]);

  // For numeric_waist_inseam, size_label is derived from the two number
  // inputs rather than typed directly.
  useEffect(() => {
    if (sizeSystem === 'numeric_waist_inseam') {
      update({ sizeLabel: waistInseamLabel(waist, inseam) });
    }
  }, [sizeSystem, waist, inseam, update]);

  return { ...fields, sizeOptions };
}
