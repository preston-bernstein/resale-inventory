import { CLOTHING_MEASUREMENT_FIELDS, type ClothingMeasurementField, type SizeSystem } from '@/lib/clothing';
import { assignOptionalNumber, assignOptionalText, parseInteger } from './itemBody';

type Measurements = Record<ClothingMeasurementField, string>;

export const INITIAL_CLOTHING_VALUES = {
  title: '',
  titleTouched: false,
  brand: '',
  sizeLabel: '',
  sizeSystem: null as SizeSystem | null,
  waist: '',
  inseam: '',
  color: '',
  material: '',
  genderDepartment: '',
  condition: 'EUC', // most closet-clearout items are used, not deadstock
  weightOz: '',
  acquisitionCost: '',
  acquisitionDate: '',
  measurements: {
    pit_to_pit_in: '',
    length_in: '',
    sleeve_length_in: '',
    waist_in: '',
    rise_in: '',
    inseam_in: '',
    leg_opening_in: '',
    hip_in: '',
  } as Measurements,
};

export type ClothingValues = typeof INITIAL_CLOTHING_VALUES;

type TextKey = { [K in keyof ClothingValues]: ClothingValues[K] extends string ? K : never }[keyof ClothingValues];

export interface ClothingFieldsProps {
  values: ClothingValues;
  bind: (key: TextKey) => (value: string) => void;
  update: (patch: Partial<ClothingValues>) => void;
  errors: Record<string, string>;
}

// Playbook title formula: Brand + Item Type + Distinguishing Style + Key
// Attribute (color/material) + Size. We only capture brand/color/size
// structurally — "item type" (e.g. "Jeans", "Dress") isn't a field of its
// own, so the suggestion leaves a bracketed placeholder for the operator to
// replace inline rather than guessing a garment type from nothing.
export function suggestTitle(brand: string, color: string, sizeLabel: string): string {
  const parts = [brand.trim() || '[Brand]', '[item type]'];
  if (color.trim()) parts.push(color.trim());
  parts.push(sizeLabel.trim() ? `Size ${sizeLabel.trim()}` : '[Size]');
  return parts.join(' ');
}

/** `WxI` once both numbers are filled, else empty so an incomplete pair never submits. */
export function waistInseamLabel(waist: string, inseam: string): string {
  return waist.trim() && inseam.trim() ? `${waist.trim()}x${inseam.trim()}` : '';
}

function requiredClothingBody(values: ClothingValues, costCents: number): Record<string, unknown> {
  const brand = values.brand.trim();
  const sizeLabel = values.sizeLabel.trim();
  return {
    category: 'clothing',
    title: values.title.trim() || `${brand} ${sizeLabel}`.trim(),
    brand,
    size_label: sizeLabel,
    condition: values.condition,
    acquisition_cost: costCents,
    acquisition_date: values.acquisitionDate,
  };
}

export function buildClothingBody(values: ClothingValues, costCents: number): Record<string, unknown> {
  const body = requiredClothingBody(values, costCents);
  if (values.sizeSystem) body.size_system = values.sizeSystem;
  assignOptionalText(body, 'color', values.color);
  assignOptionalText(body, 'material', values.material);
  assignOptionalText(body, 'gender_department', values.genderDepartment);
  assignOptionalNumber(body, 'weight_oz', values.weightOz, parseInteger);
  for (const field of CLOTHING_MEASUREMENT_FIELDS) {
    assignOptionalNumber(body, field, values.measurements[field], parseFloat);
  }
  return body;
}
