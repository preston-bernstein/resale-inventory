import { assignOptionalNumber, assignOptionalText, parseInteger } from './itemBody';

// device_type is fixed to 'laptop' for this increment (FR3 / out-of-scope —
// no UI control for it yet), so it's always sent but never rendered.
const DEVICE_TYPE = 'laptop';

export const INITIAL_ELECTRONICS_VALUES = {
  brand: '',
  model: '',
  processor: '',
  ramGb: '',
  storageGb: '',
  screenSizeIn: '',
  batteryHealthPct: '',
  batteryCycleCount: '',
  condition: 'Good',
  acquisitionCost: '',
  acquisitionDate: '',
};

export type ElectronicsValues = typeof INITIAL_ELECTRONICS_VALUES;

export function buildElectronicsBody(values: ElectronicsValues, costCents: number): Record<string, unknown> {
  const body: Record<string, unknown> = {
    category: 'electronics',
    device_type: DEVICE_TYPE,
    title: `${values.brand.trim()} ${values.model.trim()}`.trim(),
    brand: values.brand.trim(),
    model: values.model.trim(),
    condition: values.condition,
    acquisition_cost: costCents,
    acquisition_date: values.acquisitionDate,
  };
  assignOptionalText(body, 'processor', values.processor);
  assignOptionalNumber(body, 'ram_gb', values.ramGb, parseInteger);
  assignOptionalNumber(body, 'storage_gb', values.storageGb, parseInteger);
  assignOptionalNumber(body, 'screen_size_in', values.screenSizeIn, parseFloat);
  assignOptionalNumber(body, 'battery_health_pct', values.batteryHealthPct, parseInteger);
  assignOptionalNumber(body, 'battery_cycle_count', values.batteryCycleCount, parseInteger);
  return body;
}
