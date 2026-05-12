export type Cloud = 'AWS' | 'Azure' | 'GCP';
export type ConnectorType = 'cdc_database' | 'query_based';

// Pipeline schedule expressed in minutes between runs
export const SCHEDULE_OPTIONS = [
  { label: 'Every 5 minutes',  minutes: 5 },
  { label: 'Every 15 minutes', minutes: 15 },
  { label: 'Every 30 minutes', minutes: 30 },
  { label: 'Every hour',       minutes: 60 },
  { label: 'Every 2 hours',    minutes: 120 },
  { label: 'Every 4 hours',    minutes: 240 },
  { label: 'Every 6 hours',    minutes: 360 },
  { label: 'Every 12 hours',   minutes: 720 },
  { label: 'Once a day',       minutes: 1440 },
] as const;

export type ScheduleMinutes = typeof SCHEDULE_OPTIONS[number]['minutes'];

// Serverless DBU price (ingestion) by cloud + region
export const REGION_OPTIONS: Record<Cloud, { label: string; serverlessPrice: number }[]> = {
  AWS: [
    { label: 'US East (N. Virginia)',   serverlessPrice: 0.35 },
    { label: 'US East (Ohio)',          serverlessPrice: 0.35 },
    { label: 'US West (N. California)', serverlessPrice: 0.37 },
    { label: 'US West (Oregon)',        serverlessPrice: 0.35 },
    { label: 'Canada',                  serverlessPrice: 0.37 },
    { label: 'Europe (France)',         serverlessPrice: 0.39 },
    { label: 'Europe (Frankfurt)',      serverlessPrice: 0.39 },
    { label: 'Europe (Ireland)',        serverlessPrice: 0.39 },
    { label: 'Europe (London)',         serverlessPrice: 0.39 },
    { label: 'SA (Brazil)',             serverlessPrice: 0.46 },
    { label: 'AP (Mumbai)',             serverlessPrice: 0.37 },
    { label: 'AP (Seoul)',              serverlessPrice: 0.39 },
    { label: 'AP (Singapore)',          serverlessPrice: 0.39 },
    { label: 'AP (Sydney)',             serverlessPrice: 0.39 },
    { label: 'AP (Tokyo)',              serverlessPrice: 0.39 },
  ],
  Azure: [
    { label: 'US East',              serverlessPrice: 0.45 },
    { label: 'US East 2',            serverlessPrice: 0.45 },
    { label: 'US West',              serverlessPrice: 0.47 },
    { label: 'US West 2',            serverlessPrice: 0.45 },
    { label: 'US West 3',            serverlessPrice: 0.45 },
    { label: 'US Central',           serverlessPrice: 0.47 },
    { label: 'US North Central',     serverlessPrice: 0.45 },
    { label: 'US South Central',     serverlessPrice: 0.50 },
    { label: 'US West Central',      serverlessPrice: 0.50 },
    { label: 'Canada Central',       serverlessPrice: 0.47 },
    { label: 'Canada East',          serverlessPrice: 0.47 },
    { label: 'Mexico Central',       serverlessPrice: 0.48 },
    { label: 'North Europe',         serverlessPrice: 0.47 },
    { label: 'West Europe',          serverlessPrice: 0.50 },
    { label: 'France Central',       serverlessPrice: 0.50 },
    { label: 'Germany West Central', serverlessPrice: 0.50 },
    { label: 'Australia East',       serverlessPrice: 0.50 },
    { label: 'Australia Central 2',  serverlessPrice: 0.50 },
    { label: 'Australia Central',    serverlessPrice: 0.50 },
    { label: 'Australia Southeast',  serverlessPrice: 0.52 },
    { label: 'UK South',             serverlessPrice: 0.50 },
    { label: 'UK West',              serverlessPrice: 0.50 },
    { label: 'Norway East',          serverlessPrice: 0.52 },
    { label: 'Sweden Central',       serverlessPrice: 0.47 },
    { label: 'Switzerland North',    serverlessPrice: 0.56 },
    { label: 'Switzerland West',     serverlessPrice: 0.65 },
    { label: 'Brazil South',         serverlessPrice: 0.59 },
    { label: 'South Africa North',   serverlessPrice: 0.52 },
    { label: 'Asia East',            serverlessPrice: 0.52 },
    { label: 'Asia Southeast',       serverlessPrice: 0.50 },
    { label: 'UAE North',            serverlessPrice: 0.50 },
    { label: 'Korea Central',        serverlessPrice: 0.50 },
    { label: 'India Central',        serverlessPrice: 0.47 },
    { label: 'India South',          serverlessPrice: 0.54 },
    { label: 'India West',           serverlessPrice: 0.52 },
    { label: 'Japan East',           serverlessPrice: 0.50 },
    { label: 'Japan West',           serverlessPrice: 0.50 },
  ],
  GCP: [
    { label: 'US (Virginia)',       serverlessPrice: 0.35 },
    { label: 'US (Iowa)',           serverlessPrice: 0.35 },
    { label: 'US (South Carolina)', serverlessPrice: 0.35 },
    { label: 'US (Oregon)',         serverlessPrice: 0.35 },
    { label: 'US (Nevada)',         serverlessPrice: 0.35 },
    { label: 'Asia (Singapore)',    serverlessPrice: 0.39 },
    { label: 'Asia (Tokyo)',        serverlessPrice: 0.39 },
    { label: 'Canada (Quebec)',     serverlessPrice: 0.37 },
    { label: 'Europe (Belgium)',    serverlessPrice: 0.39 },
    { label: 'Europe (Frankfurt)',  serverlessPrice: 0.39 },
    { label: 'India (Mumbai)',      serverlessPrice: 0.37 },
  ],
};

// Classic compute DBU price (gateway) — flat per cloud
const CLASSIC_DBU_PRICE: Record<Cloud, number> = {
  AWS:   0.36,
  Azure: 0.54,
  GCP:   0.36,
};

// ─── CDC Model ───────────────────────────────────────────────────────────────
//
// Hybrid model combining Q-VAL-9 (volume tiers) and Q-VAL-11 (power-law scaling).
//
// CT = COMPUTE_TIME: session/connection overhead.
//   Drives from frequency and table count only (Q-VAL-11).
//   CT_daily = 0.559 × runs^0.40 × tables^0.12
//
// SLOT = COMPUTE_SLOT: data-movement compute.
//   Base cost from Q-VAL-9 volume tiers (calibrated at 24 runs/day, 10 tables).
//   Scaled by frequency and table count using Q-VAL-11 elasticities.
//   SLOT_daily = slotBase(mRows/day) × (runs/24)^0.75 × (tables/10)^0.32
//
// Q-VAL-11 found volume has tiny independent effect (γ=0.08 in controlled slice)
// but the Q-VAL-9 aggregate pattern (which includes confounding with frequency
// and table count) is used here to give volume-sensitive estimates that match
// customer expectations for large vs small pipelines.

const CDC_CT_BASE         = 0.559;
const CDC_CT_RUNS_EXP     = 0.40;
const CDC_CT_TABLES_EXP   = 0.12;

// SLOT volume tier base rates from Q-VAL-9 (calibrated at 24 runs/day, 10 tables).
// At different volumes these implied rates are: 1.89 DBU/M at 1M-10M rows,
// 0.54 DBU/M at 10M-100M rows, 0.57 DBU/M at 100M+ rows (Q-VAL-9 SLOT medians
// divided by geometric-mean row count of each bucket).
const CDC_SLOT_VOLUME_TIERS: { maxMRowsPerDay: number; dbuPerMRows: number; label: string }[] = [
  { maxMRowsPerDay: 1,        dbuPerMRows: 0,    label: 'under 1M rows/day'    },
  { maxMRowsPerDay: 10,       dbuPerMRows: 1.89, label: '1M to 10M rows/day'   },
  { maxMRowsPerDay: 100,      dbuPerMRows: 0.54, label: '10M to 100M rows/day' },
  { maxMRowsPerDay: Infinity, dbuPerMRows: 0.57, label: '100M+ rows/day'       },
];
const CDC_SLOT_RUNS_EXP     = 0.75;   // frequency elasticity (Q-VAL-11)
const CDC_SLOT_TABLES_EXP   = 0.32;   // table-count elasticity (Q-VAL-11)
const CDC_SLOT_REF_RUNS     = 24;     // reference: hourly schedule
const CDC_SLOT_REF_TABLES   = 10;     // reference: 10 tables

// Max tables recommended per pipeline before splitting into multiple pipelines/gateways
export const MAX_TABLES_PER_PIPELINE = 250;

// QBC row size assumption (~2 KB/row). Used only for QBC row-count estimation.
// Cannot be validated from billing data (bytes_ingested is NULL for DB connectors).
const APPROX_M_ROWS_PER_GB = 0.5;

// ─── QBC Model ───────────────────────────────────────────────────────────────
//
// Validated against Q-VAL-4 and Q-VAL-5 (n=5,527+ pipeline-days).
//
// Fixed overhead: 0.81 DBU/day on active days (Q-VAL-4).
// Variable (row-based) tiers validated per Q-VAL-5 using Total DBU/M rows/run.

export const QBC_OVERHEAD_PER_DAY = 0.81;

// Variable tiers: Total DBU per M rows per run (Q-VAL-5 actuals)
export const QBC_VARIABLE_TIERS: { maxRows: number; dbuPerMRows: number; label: string }[] = [
  { maxRows: 1_000_000,     dbuPerMRows: 0,    label: 'under 1M rows/run'     },
  { maxRows: 10_000_000,    dbuPerMRows: 0.68, label: '1M to 10M rows/run'    },
  { maxRows: 100_000_000,   dbuPerMRows: 0.48, label: '10M to 100M rows/run'  },
  { maxRows: Infinity,      dbuPerMRows: 0.22, label: '100M+ rows/run'        },
];

export function qbcVariablePerRun(rows: number): { dbuPerRun: number; volumeLabel: string } {
  const rowsM = rows / 1_000_000;
  const variableTier = QBC_VARIABLE_TIERS.find((t) => rows <= t.maxRows)
    ?? QBC_VARIABLE_TIERS[QBC_VARIABLE_TIERS.length - 1];
  return {
    dbuPerRun: variableTier.dbuPerMRows * rowsM,
    volumeLabel: variableTier.label,
  };
}

// ─── Interfaces ──────────────────────────────────────────────────────────────

export interface CalculatorInput {
  connectorType: ConnectorType;
  snapshotGb: number;
  dailyCdcGb: number;
  numTables: number;               // drives CDC serverless cost (CT+SLOT) and gateway count recommendation
  pipelineScheduleMinutes: ScheduleMinutes;
  cloud: Cloud;
  region: string;
  // Advanced
  additionalReloads: number;
  sourceActiveDaysPerMonth: number;
  daysPerMonth: number;
}

export interface CalculatorResult {
  connectorType: ConnectorType;
  totalSnapshotRuns: number;
  runsPerDay: number;
  runsPerMonth: number;
  // CDC-specific (hybrid model, Q-VAL-9 + Q-VAL-11)
  cdcCtDbuPerDay: number;
  cdcSlotDbuPerDay: number;
  cdcCtDbu: number;
  cdcSlotDbu: number;
  cdcCtMonthlyCost: number;
  cdcSlotMonthlyCost: number;
  tablesPerPipeline: number;
  dailyCdcMRows: number;
  cdcVolumeRateLabel: string;
  cdcSnapshotMRows: number;
  cdcSnapshotVolumeLabel: string;
  snapshotDbu: number;
  // QBC-specific
  qbcOngoingOverheadDbuPerDay: number;
  qbcOngoingOverheadDbu: number;
  qbcSnapshotRowsPerRun: number;
  qbcSnapshotVolumeLabel: string;
  qbcPollingRowsPerRun: number;
  qbcPollingVolumeLabel: string;
  qbcVariableDbuPerPollingRun: number;
  qbcPollingDbu: number;
  // Totals
  ingestionDbu: number;
  gatewayDbuPerDay: number;
  gatewayDbuPerMonth: number;
  serverlessDbuPrice: number;
  classicDbuPrice: number;
  freeDbus: number;
  freeGatewayDbu: number;
  freeRemainingAfterGateway: number;
  discountedGatewayDbu: number;
  discountedGatewayMonthlyCost: number;
  // Echoed inputs / derived
  numTables: number;
  numGateways: number;
  dailyCdcGb: number;
  daysPerMonth: number;
  sourceActiveDaysPerMonth: number;
  // Per-component costs (before discount)
  gatewayMonthlyCost: number;
  snapshotMonthlyCost: number;
  qbcOverheadMonthlyCost: number;
  qbcPollingMonthlyCost: number;
  originalIngestionCost: number;
  discountedIngestionDbu: number;
  discountedIngestionCost: number;
  // Totals
  originalMonthly: number;
  discountedMonthly: number;
  originalAnnual: number;
  discountedAnnual: number;
  ongoingMonthly: number;
  discountedOngoingMonthly: number;
  monthlySavings: number;
}

// ─── Gateway constants ────────────────────────────────────────────────────────
// Calibrated from real customer pipelines in production logfood:
// AWS: 6,234 gateways median 27.92 DBU/day
// Azure: 9,137 gateways median 30.68 DBU/day
// GCP: 209 gateways median 40.32 DBU/day
const GATEWAY_DBU_PER_DAY: Record<Cloud, number> = {
  AWS:   27.92,
  Azure: 30.68,
  GCP:   40.32,
};

const FREE_INGESTION_DBUS_PER_DAY = 100;

// ─── Main calculation ─────────────────────────────────────────────────────────

export function calculate(input: CalculatorInput): CalculatorResult {
  const {
    connectorType,
    snapshotGb,
    dailyCdcGb,
    numTables,
    pipelineScheduleMinutes,
    cloud,
    region,
    additionalReloads,
    sourceActiveDaysPerMonth,
    daysPerMonth,
  } = input;

  // Cost is always calculated for 1 pipeline (1 gateway).
  // tablesPerPipeline caps at MAX_TABLES_PER_PIPELINE for the power-law formula.
  const numGateways = 1;
  const tablesPerPipeline = Math.min(numTables, MAX_TABLES_PER_PIPELINE);

  const classicDbuPrice = CLASSIC_DBU_PRICE[cloud];
  const regionEntry = REGION_OPTIONS[cloud].find((r) => r.label === region) ?? REGION_OPTIONS[cloud][0];
  const serverlessDbuPrice = regionEntry.serverlessPrice;

  const totalSnapshotRuns = 1 + additionalReloads;
  const runsPerDay = (24 * 60) / pipelineScheduleMinutes;
  const runsPerMonth = runsPerDay * sourceActiveDaysPerMonth;

  // CDC hybrid model fields
  let cdcCtDbuPerDay = 0;
  let cdcSlotDbuPerDay = 0;
  let cdcCtDbu = 0;
  let cdcSlotDbu = 0;
  let dailyCdcMRows = 0;
  let cdcVolumeRateLabel = '';
  let cdcSnapshotMRows = 0;
  let cdcSnapshotVolumeLabel = '';

  // Shared / QBC fields
  let snapshotDbu = 0;
  let gatewayDbuPerDay = 0;
  let gatewayDbuPerMonth = 0;
  let gatewayMonthlyCost = 0;
  let qbcOngoingOverheadDbuPerDay = 0;
  let qbcOngoingOverheadDbu = 0;
  let qbcSnapshotRowsPerRun = 0;
  let qbcSnapshotVolumeLabel = '';
  let qbcPollingRowsPerRun = 0;
  let qbcPollingVolumeLabel = '';
  let qbcVariableDbuPerPollingRun = 0;
  let qbcPollingDbu = 0;

  if (connectorType === 'cdc_database') {
    // CT: session overhead — frequency and table count only (Q-VAL-11).
    cdcCtDbuPerDay = CDC_CT_BASE
      * Math.pow(runsPerDay, CDC_CT_RUNS_EXP)
      * Math.pow(tablesPerPipeline, CDC_CT_TABLES_EXP);

    // SLOT: volume base from Q-VAL-9 tiers, scaled by frequency and table count (Q-VAL-11).
    dailyCdcMRows = dailyCdcGb * APPROX_M_ROWS_PER_GB;
    const volTier = CDC_SLOT_VOLUME_TIERS.find((t) => dailyCdcMRows <= t.maxMRowsPerDay)
      ?? CDC_SLOT_VOLUME_TIERS[CDC_SLOT_VOLUME_TIERS.length - 1];
    cdcVolumeRateLabel = volTier.label;
    const slotBase = volTier.dbuPerMRows * dailyCdcMRows;
    const freqFactor   = Math.pow(runsPerDay / CDC_SLOT_REF_RUNS,   CDC_SLOT_RUNS_EXP);
    const tableFactor  = Math.pow(tablesPerPipeline / CDC_SLOT_REF_TABLES, CDC_SLOT_TABLES_EXP);
    cdcSlotDbuPerDay = slotBase * freqFactor * tableFactor;

    cdcCtDbu   = cdcCtDbuPerDay   * sourceActiveDaysPerMonth;
    cdcSlotDbu = cdcSlotDbuPerDay * sourceActiveDaysPerMonth;

    // CDC snapshot: one-time managed ingestion cost for initial full load.
    // Treated as a single long run (1 run/day in the power-law frequency factor).
    cdcSnapshotMRows = snapshotGb * APPROX_M_ROWS_PER_GB;
    if (cdcSnapshotMRows > 0) {
      const snapVolTier = CDC_SLOT_VOLUME_TIERS.find((t) => cdcSnapshotMRows <= t.maxMRowsPerDay)
        ?? CDC_SLOT_VOLUME_TIERS[CDC_SLOT_VOLUME_TIERS.length - 1];
      cdcSnapshotVolumeLabel = snapVolTier.label;
      const snapSlotBase   = snapVolTier.dbuPerMRows * cdcSnapshotMRows;
      const snapFreqFactor  = Math.pow(1 / CDC_SLOT_REF_RUNS, CDC_SLOT_RUNS_EXP);   // 1 run
      const snapTableFactor = Math.pow(tablesPerPipeline / CDC_SLOT_REF_TABLES, CDC_SLOT_TABLES_EXP);
      const snapCtPerRun   = CDC_CT_BASE * Math.pow(tablesPerPipeline, CDC_CT_TABLES_EXP); // 1^0.40 = 1
      const snapSlotPerRun = snapSlotBase * snapFreqFactor * snapTableFactor;
      snapshotDbu = (snapCtPerRun + snapSlotPerRun) * totalSnapshotRuns;
    }

    // Gateway: classic compute running 24x7, 1 per pipeline.
    gatewayDbuPerDay   = GATEWAY_DBU_PER_DAY[cloud];
    gatewayDbuPerMonth = gatewayDbuPerDay * daysPerMonth * numGateways;
    gatewayMonthlyCost = gatewayDbuPerMonth * classicDbuPrice;

  } else {
    // QBC: no gateway.
    // Fixed overhead: 0.81 DBU/day session-level charge (Q-VAL-4, active days).
    // Variable rows-based component tiered per run (Q-VAL-5 total DBU/M tiers).
    qbcOngoingOverheadDbuPerDay = QBC_OVERHEAD_PER_DAY;
    qbcOngoingOverheadDbu = qbcOngoingOverheadDbuPerDay * sourceActiveDaysPerMonth;

    // Initial snapshot: overhead for snapshot day + variable rows cost
    qbcSnapshotRowsPerRun = snapshotGb * APPROX_M_ROWS_PER_GB * 1_000_000;
    const snapshotVar = qbcVariablePerRun(qbcSnapshotRowsPerRun);
    qbcSnapshotVolumeLabel = snapshotVar.volumeLabel;
    snapshotDbu = (QBC_OVERHEAD_PER_DAY + snapshotVar.dbuPerRun) * totalSnapshotRuns;

    // Polling runs: overhead is daily (accounted above); variable scales with rows per run
    qbcPollingRowsPerRun = dailyCdcGb > 0
      ? (dailyCdcGb * APPROX_M_ROWS_PER_GB * 1_000_000) / runsPerDay
      : 0;
    const pollingVar = qbcVariablePerRun(qbcPollingRowsPerRun);
    qbcPollingVolumeLabel = pollingVar.volumeLabel;
    qbcVariableDbuPerPollingRun = pollingVar.dbuPerRun;
    qbcPollingDbu = qbcPollingRowsPerRun > 0 ? qbcVariableDbuPerPollingRun * runsPerMonth : 0;
  }

  const ingestionDbu = cdcCtDbu + cdcSlotDbu + snapshotDbu + qbcOngoingOverheadDbu + qbcPollingDbu;

  const cdcCtMonthlyCost   = cdcCtDbu   * serverlessDbuPrice;
  const cdcSlotMonthlyCost = cdcSlotDbu * serverlessDbuPrice;
  const snapshotMonthlyCost = snapshotDbu * serverlessDbuPrice;
  const qbcOverheadMonthlyCost = qbcOngoingOverheadDbu * serverlessDbuPrice;
  const qbcPollingMonthlyCost = qbcPollingDbu * serverlessDbuPrice;

  // Free tier applies to the combined pool of gateway + serverless DBUs.
  // Gateway DBUs are consumed first, then any remaining free DBUs offset serverless.
  const freeDbus = FREE_INGESTION_DBUS_PER_DAY * daysPerMonth;
  const freeGatewayDbu = Math.min(gatewayDbuPerMonth, freeDbus);
  const freeRemainingAfterGateway = freeDbus - freeGatewayDbu;
  const discountedGatewayDbu = gatewayDbuPerMonth - freeGatewayDbu;
  const discountedGatewayMonthlyCost = discountedGatewayDbu * classicDbuPrice;

  const originalIngestionCost = ingestionDbu * serverlessDbuPrice;
  const discountedIngestionDbu = Math.max(0, ingestionDbu - freeRemainingAfterGateway);
  const discountedIngestionCost = discountedIngestionDbu * serverlessDbuPrice;

  const originalMonthly = gatewayMonthlyCost + originalIngestionCost;
  const discountedMonthly = discountedGatewayMonthlyCost + discountedIngestionCost;
  const originalAnnual = originalMonthly * 12;
  const discountedAnnual = discountedMonthly * 12;
  const monthlySavings = originalMonthly - discountedMonthly;

  const ongoingIngestionDbu = ingestionDbu - snapshotDbu;
  const ongoingMonthly = gatewayMonthlyCost + ongoingIngestionDbu * serverlessDbuPrice;
  const discountedOngoingIngestionDbu = Math.max(0, ongoingIngestionDbu - freeRemainingAfterGateway);
  const discountedOngoingMonthly = discountedGatewayMonthlyCost + discountedOngoingIngestionDbu * serverlessDbuPrice;

  return {
    connectorType,
    totalSnapshotRuns,
    runsPerDay,
    runsPerMonth,
    cdcCtDbuPerDay,
    cdcSlotDbuPerDay,
    cdcCtDbu,
    cdcSlotDbu,
    cdcCtMonthlyCost,
    cdcSlotMonthlyCost,
    tablesPerPipeline,
    dailyCdcMRows,
    cdcVolumeRateLabel,
    cdcSnapshotMRows,
    cdcSnapshotVolumeLabel,
    snapshotDbu,
    qbcOngoingOverheadDbuPerDay,
    qbcOngoingOverheadDbu,
    qbcSnapshotRowsPerRun,
    qbcSnapshotVolumeLabel,
    qbcPollingRowsPerRun,
    qbcPollingVolumeLabel,
    qbcVariableDbuPerPollingRun,
    qbcPollingDbu,
    ingestionDbu,
    gatewayDbuPerDay,
    gatewayDbuPerMonth,
    serverlessDbuPrice,
    classicDbuPrice,
    freeDbus,
    freeGatewayDbu,
    freeRemainingAfterGateway,
    discountedGatewayDbu,
    discountedGatewayMonthlyCost,
    numTables,
    numGateways,
    dailyCdcGb,
    daysPerMonth,
    sourceActiveDaysPerMonth,
    gatewayMonthlyCost,
    snapshotMonthlyCost,
    qbcOverheadMonthlyCost,
    qbcPollingMonthlyCost,
    originalIngestionCost,
    discountedIngestionDbu,
    discountedIngestionCost,
    originalMonthly,
    discountedMonthly,
    originalAnnual,
    discountedAnnual,
    ongoingMonthly,
    discountedOngoingMonthly,
    monthlySavings,
  };
}

export const DEFAULT_INPUTS: CalculatorInput = {
  connectorType: 'cdc_database',
  snapshotGb: 0,
  dailyCdcGb: 0,
  numTables: 10,
  pipelineScheduleMinutes: 60,
  cloud: 'AWS',
  region: 'US East (N. Virginia)',
  additionalReloads: 0,
  sourceActiveDaysPerMonth: 30,
  daysPerMonth: 30,
};
