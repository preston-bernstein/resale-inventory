import { LAPTOP_BRANDS } from '@/lib/constants';
import { FieldError } from './FieldError';
import { LABEL_CLASS, LabeledInput, SelectControl } from './formFields';
import type { ElectronicsValues } from './electronicsForm';

export interface ElectronicsFieldsProps {
  values: ElectronicsValues;
  bind: (key: keyof ElectronicsValues) => (value: string) => void;
  errors: Record<string, string>;
}

export function ElectronicsIdentityFields({ values, bind, errors }: ElectronicsFieldsProps) {
  return (
    <>
      <div>
        <label className={LABEL_CLASS}>Brand *</label>
        <SelectControl
          required
          value={values.brand}
          onValueChange={bind('brand')}
          options={LAPTOP_BRANDS}
          emptyLabel="Select..."
        />
        <FieldError message={errors.brand} />
      </div>

      <LabeledInput label="Model *" required value={values.model} onValueChange={bind('model')} error={errors.model} />

      <LabeledInput label="Processor" value={values.processor} onValueChange={bind('processor')} error={errors.processor} />
    </>
  );
}

export function ElectronicsHardwareFields({ values, bind, errors }: ElectronicsFieldsProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <LabeledInput label="RAM (GB)" type="number" step="1" min="1" value={values.ramGb} onValueChange={bind('ramGb')} error={errors.ram_gb} />

        <LabeledInput label="Storage (GB)" type="number" step="1" min="1" value={values.storageGb} onValueChange={bind('storageGb')} error={errors.storage_gb} />
      </div>

      <LabeledInput label="Screen Size (in)" type="number" step="0.1" min="0.1" value={values.screenSizeIn} onValueChange={bind('screenSizeIn')} error={errors.screen_size_in} />
    </>
  );
}

export function ElectronicsBatteryFields({ values, bind, errors }: ElectronicsFieldsProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <LabeledInput label="Battery Health (%)" type="number" step="1" min="0" max="100" value={values.batteryHealthPct} onValueChange={bind('batteryHealthPct')} error={errors.battery_health_pct} />

      <LabeledInput label="Battery Cycle Count" type="number" step="1" min="0" value={values.batteryCycleCount} onValueChange={bind('batteryCycleCount')} error={errors.battery_cycle_count} />
    </div>
  );
}
