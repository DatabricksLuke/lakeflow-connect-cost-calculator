import type { Cloud, ConnectorType, CalculatorInput, ScheduleMinutes } from '@/lib/calculator';
import { DEFAULT_INPUTS, SCHEDULE_OPTIONS, REGION_OPTIONS, MAX_TABLES_PER_PIPELINE } from '@/lib/calculator';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, Label } from '@databricks/appkit-ui/react';

type Unit = 'MB' | 'GB' | 'TB';

const TO_GB: Record<Unit, number> = {
  MB: 1 / 1024,
  GB: 1,
  TB: 1024,
};

// Lets the user freely clear/type a value; only commits on blur
interface NumericInputProps {
  id: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (n: number) => void;
  className?: string;
}

function NumericInput({ id, value, min, max, step, onChange, className }: NumericInputProps) {
  const [raw, setRaw] = useState<string>(String(value));
  const displayVal = document.activeElement?.id === id ? raw : String(value);

  function commit(str: string) {
    const n = parseFloat(str);
    if (isNaN(n)) { setRaw(String(value)); return; }
    const clamped = Math.max(min ?? -Infinity, Math.min(max ?? Infinity, n));
    setRaw(String(clamped));
    onChange(clamped);
  }

  return (
    <input
      id={id}
      type="number"
      min={min}
      max={max}
      step={step}
      value={displayVal}
      onChange={(e) => setRaw(e.target.value)}
      onBlur={(e) => commit(e.target.value)}
      className={className}
    />
  );
}

interface SizeInputProps {
  id: string;
  label: string;
  valueGb: number;
  onChange: (gb: number) => void;
}

function SizeInput({ id, label, valueGb, onChange }: SizeInputProps) {
  const [unit, setUnit] = useState<Unit>('GB');
  const [raw, setRaw] = useState<string>(valueGb === 0 ? '' : String(valueGb / TO_GB['GB']));

  function handleValueChange(e: React.ChangeEvent<HTMLInputElement>) {
    setRaw(e.target.value);
    const n = parseFloat(e.target.value) || 0;
    onChange(n * TO_GB[unit]);
  }

  function handleUnitChange(newUnit: Unit) {
    setUnit(newUnit);
    // Keep the displayed number the same — just reinterpret it in the new unit
    const n = parseFloat(raw) || 0;
    onChange(n * TO_GB[newUnit]);
  }

  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <input
          id={id}
          type="number"
          min={0}
          step={unit === 'TB' ? 0.1 : unit === 'GB' ? 1 : 100}
          value={raw}
          onChange={handleValueChange}
          placeholder="0"
          className="flex-1 h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
        <div className="flex rounded-md border border-input overflow-hidden text-sm">
          {(['MB', 'GB', 'TB'] as Unit[]).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => handleUnitChange(u)}
              className={`px-3 h-9 transition-colors ${
                unit === u
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-background text-muted-foreground hover:bg-muted'
              }`}
            >
              {u}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

interface InputPanelProps {
  inputs: CalculatorInput;
  onChange: (inputs: CalculatorInput) => void;
}

export function InputPanel({ inputs, onChange }: InputPanelProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  function set<K extends keyof CalculatorInput>(key: K, value: CalculatorInput[K]) {
    onChange({ ...inputs, [key]: value });
  }

  const inputClass =
    'w-24 h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

  const isCdc = inputs.connectorType === 'cdc_database';

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base uppercase tracking-wide text-muted-foreground">
          Your Setup
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">

        {/* Connector type */}
        <div className="space-y-1.5">
          <Label>Connector type</Label>
          <div className="flex gap-3">
            {([
              { value: 'cdc_database', label: 'CDC database connector' },
              { value: 'query_based', label: 'Query based connector' },
            ] as { value: ConnectorType; label: string }[]).map(({ value, label }) => (
              <label key={value} className="flex items-center gap-1.5 cursor-pointer text-sm">
                <input
                  type="radio"
                  name="connectorType"
                  value={value}
                  checked={inputs.connectorType === value}
                  onChange={() => set('connectorType', value)}
                  className="accent-primary"
                />
                {label}
              </label>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {isCdc
              ? 'SQL Server, MySQL, PostgreSQL, Oracle. Uses a gateway and CDC log capture.'
              : 'SQL Server, MySQL, PostgreSQL, Oracle, Teradata. Polls the source using cursor based queries, no gateway required.'}
          </p>
        </div>

        {/* Cloud + Region */}
        <div className="space-y-2">
          <div className="space-y-1.5">
            <Label>Cloud provider</Label>
            <div className="flex gap-3">
              {(['AWS', 'Azure', 'GCP'] as Cloud[]).map((cloud) => (
                <label key={cloud} className="flex items-center gap-1.5 cursor-pointer text-sm">
                  <input
                    type="radio"
                    name="cloud"
                    value={cloud}
                    checked={inputs.cloud === cloud}
                    onChange={() => onChange({ ...inputs, cloud, region: REGION_OPTIONS[cloud][0].label })}
                    className="accent-primary"
                  />
                  {cloud}
                </label>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="region">Region</Label>
            <select
              id="region"
              value={inputs.region}
              onChange={(e) => set('region', e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {REGION_OPTIONS[inputs.cloud].map((r) => (
                <option key={r.label} value={r.label}>
                  {r.label} (${r.serverlessPrice.toFixed(2)}/DBU)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Snapshot size */}
        <SizeInput
          id="snapshot-size"
          label="How much data are you migrating? (initial snapshot)"
          valueGb={inputs.snapshotGb}
          onChange={(gb) => set('snapshotGb', gb)}
        />

        {/* Daily change volume */}
        <div className="space-y-1">
          <SizeInput
            id="cdc-volume"
            label="How much data changes per day on average?"
            valueGb={inputs.dailyCdcGb}
            onChange={(gb) => set('dailyCdcGb', gb)}
          />
          <p className="text-xs text-muted-foreground">
            Affects the data-movement cost. Assumes ~2 KB average row size (~0.5M rows per GB).
          </p>
        </div>

        {/* Number of tables — both connector types */}
        <div className="space-y-1">
          <Label htmlFor="num-tables">How many tables are in this pipeline?</Label>
          <NumericInput
            id="num-tables"
            value={inputs.numTables}
            min={1}
            step={1}
            onChange={(n) => set('numTables', Math.max(1, Math.round(n)))}
            className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
          <p className="text-xs text-muted-foreground">
            {isCdc ? (() => {
              const pipelines = Math.max(1, Math.ceil(inputs.numTables / MAX_TABLES_PER_PIPELINE));
              return pipelines > 1
                ? `With ${inputs.numTables.toLocaleString()} tables, we recommend ${pipelines} pipelines (max ${MAX_TABLES_PER_PIPELINE} tables each). The cost shown is per pipeline. More tables increase ingestion cost.`
                : `Up to ${MAX_TABLES_PER_PIPELINE} tables per pipeline. More tables increase ingestion cost. The cost shown is for this single pipeline.`;
            })() : 'More tables increase the daily overhead cost.'}
          </p>
        </div>

        {/* Pipeline schedule — both connector types */}
        <div className="space-y-1">
          <Label htmlFor="pipeline-schedule">How often does the pipeline run?</Label>
          <select
            id="pipeline-schedule"
            value={inputs.pipelineScheduleMinutes}
            onChange={(e) => set('pipelineScheduleMinutes', Number(e.target.value) as ScheduleMinutes)}
            className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {SCHEDULE_OPTIONS.map((opt) => (
              <option key={opt.minutes} value={opt.minutes}>
                {opt.label}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">
            {isCdc
              ? 'More frequent runs increase cost — running every 5 minutes costs significantly more than once a day. Choose the slowest schedule that meets your freshness needs.'
              : 'Affects how many rows are pulled per run — fewer, larger batches may cross into a different cost tier.'}
          </p>
        </div>


        {/* Advanced settings */}
        <div>
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex items-center gap-1 text-sm text-primary hover:underline"
          >
            <span className="text-xs">{showAdvanced ? '▾' : '▸'}</span>
            Advanced settings
          </button>

          {showAdvanced && (
            <div className="mt-4 space-y-4 border-l-2 border-muted pl-4">

              <div className="space-y-1">
                <Label htmlFor="additional-reloads">Additional full reloads per month</Label>
                <div className="flex items-center gap-2">
                  <NumericInput
                    id="additional-reloads"
                    value={inputs.additionalReloads}
                    min={0}
                    max={31}
                    step={1}
                    onChange={(n) => set('additionalReloads', Math.round(n))}
                    className={inputClass}
                  />
                  <span className="text-sm text-muted-foreground">reloads / month</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Every pipeline includes 1 initial snapshot. Add reloads here for periodic full re-ingestions.
                </p>
              </div>

              <div className="space-y-1">
                <Label htmlFor="source-active-days">Days per month the source has activity</Label>
                <div className="flex items-center gap-2">
                  <NumericInput
                    id="source-active-days"
                    value={inputs.sourceActiveDaysPerMonth}
                    min={1}
                    max={31}
                    step={1}
                    onChange={(n) => set('sourceActiveDaysPerMonth', Math.round(n))}
                    className={inputClass}
                  />
                  <span className="text-sm text-muted-foreground">days / month</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Use 30 for always on systems. Use 22 for business days only sources.
                </p>
              </div>

              <div className="space-y-1">
                <Label htmlFor="days-per-month">Days per month</Label>
                <div className="flex items-center gap-2">
                  <NumericInput
                    id="days-per-month"
                    value={inputs.daysPerMonth}
                    min={28}
                    max={31}
                    step={1}
                    onChange={(n) => set('daysPerMonth', Math.round(n))}
                    className={inputClass}
                  />
                  <span className="text-sm text-muted-foreground">days</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Affects gateway compute cost and the 100 free DBUs/day tier.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onChange({
                  ...inputs,
                  additionalReloads: DEFAULT_INPUTS.additionalReloads,
                  sourceActiveDaysPerMonth: DEFAULT_INPUTS.sourceActiveDaysPerMonth,
                  daysPerMonth: DEFAULT_INPUTS.daysPerMonth,
                })}
                className="text-xs text-muted-foreground hover:text-foreground underline"
              >
                Reset to defaults
              </button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
