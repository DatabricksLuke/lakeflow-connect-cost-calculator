import { describe, it, expect } from 'vitest';
import { calculate, QBC_OVERHEAD_PER_DAY } from './calculator';
import type { CalculatorInput } from './calculator';

const BASE: CalculatorInput = {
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

describe('calculate', () => {
  // ── CDC ────────────────────────────────────────────────────────────────────

  it('CDC snapshot cost scales with snapshot size', () => {
    expect(calculate({ ...BASE, snapshotGb: 0 }).snapshotDbu).toBe(0);
    expect(calculate({ ...BASE, snapshotGb: 10000 }).snapshotDbu).toBeGreaterThan(0);
    expect(calculate({ ...BASE, snapshotGb: 10000 }).snapshotDbu).toBeGreaterThan(
      calculate({ ...BASE, snapshotGb: 100 }).snapshotDbu
    );
  });

  it('CDC ingestion cost scales with schedule frequency (Q-VAL-11)', () => {
    const hourly = calculate({ ...BASE, pipelineScheduleMinutes: 60 });
    const fiveMin = calculate({ ...BASE, pipelineScheduleMinutes: 5 });
    // Every 5 min (288 runs/day) should cost significantly more than every hour (24 runs/day)
    expect(fiveMin.ingestionDbu).toBeGreaterThan(hourly.ingestionDbu * 2);
  });

  it('CDC ingestion cost scales with table count (Q-VAL-11)', () => {
    const few = calculate({ ...BASE, numTables: 1 });
    const many = calculate({ ...BASE, numTables: 100 });
    expect(many.ingestionDbu).toBeGreaterThan(few.ingestionDbu);
  });

  it('CDC CT power-law formula matches expected value', () => {
    // 10 tables, hourly (24 runs/day): CT = 0.559 × 24^0.40 × 10^0.12 × 30 days
    const r = calculate({ ...BASE, numTables: 10, pipelineScheduleMinutes: 60, sourceActiveDaysPerMonth: 30 });
    const expectedCtPerDay = 0.559 * Math.pow(24, 0.40) * Math.pow(10, 0.12);
    expect(r.cdcCtDbu).toBeCloseTo(expectedCtPerDay * 30, 2);
  });

  it('CDC SLOT scales with data volume', () => {
    // Higher GB/day → more rows → higher SLOT tier → higher cost
    const small = calculate({ ...BASE, numTables: 10, dailyCdcGb: 2 });   // 1M rows/day
    const large = calculate({ ...BASE, numTables: 10, dailyCdcGb: 200 }); // 100M rows/day
    expect(large.cdcSlotDbu).toBeGreaterThan(small.cdcSlotDbu * 5);
  });

  it('CDC tables capped at MAX_TABLES_PER_PIPELINE for cost formula', () => {
    const at250  = calculate({ ...BASE, numTables: 250 });
    const at1000 = calculate({ ...BASE, numTables: 1000 });
    // Cost per pipeline should be identical — extra tables just require more pipelines
    expect(at250.ingestionDbu).toBeCloseTo(at1000.ingestionDbu, 4);
  });

  it('AWS gateway cost per single gateway (30 days)', () => {
    // 27.92 DBU/day × 30 days × $0.36/DBU = $301.536
    expect(calculate({ ...BASE, numTables: 10 }).gatewayMonthlyCost).toBeCloseTo(301.536, 2);
  });

  it('Azure gateway cost per single gateway (30 days)', () => {
    // 30.68 DBU/day × 30 days × $0.54/DBU = $497.016
    expect(calculate({ ...BASE, cloud: 'Azure', region: 'US East' }).gatewayMonthlyCost).toBeCloseTo(497.016, 2);
  });

  it('GCP gateway cost per single gateway (30 days)', () => {
    // 40.32 DBU/day × 30 days × $0.36/DBU = $435.456
    expect(calculate({ ...BASE, cloud: 'GCP', region: 'US (Virginia)' }).gatewayMonthlyCost).toBeCloseTo(435.456, 2);
  });

  it('gateway count is always 1 regardless of table count (cost is per pipeline)', () => {
    expect(calculate({ ...BASE, numTables: 10 }).numGateways).toBe(1);
    expect(calculate({ ...BASE, numTables: 251 }).numGateways).toBe(1);
    expect(calculate({ ...BASE, numTables: 120000 }).numGateways).toBe(1);
  });

  it('gateway cost scales with daysPerMonth', () => {
    const r28 = calculate({ ...BASE, daysPerMonth: 28 });
    const r31 = calculate({ ...BASE, daysPerMonth: 31 });
    expect(r28.gatewayMonthlyCost).toBeLessThan(r31.gatewayMonthlyCost);
  });

  it('free tier applies to gateway DBUs first, then serverless', () => {
    // AWS gateway = 27.92 × 30 = 837.6 DBUs. Free = 100 × 30 = 3000 DBUs.
    // Gateway fully covered. Remaining free offsets serverless.
    const r = calculate({ ...BASE });
    expect(r.freeGatewayDbu).toBeCloseTo(r.gatewayDbuPerMonth, 2);
    expect(r.discountedGatewayMonthlyCost).toBeCloseTo(0, 2);
  });

  it('annual is 12× monthly', () => {
    const r = calculate(BASE);
    expect(r.originalAnnual).toBeCloseTo(r.originalMonthly * 12, 0);
    expect(r.discountedAnnual).toBeCloseTo(r.discountedMonthly * 12, 0);
  });

  it('CDC ongoing monthly is less than original monthly when snapshot is present', () => {
    const r = calculate({ ...BASE, snapshotGb: 100 });
    expect(r.snapshotDbu).toBeGreaterThan(0);
    expect(r.ongoingMonthly).toBeLessThan(r.originalMonthly);
  });

  // ── QBC ────────────────────────────────────────────────────────────────────

  const QBC: CalculatorInput = {
    ...BASE,
    connectorType: 'query_based',
    snapshotGb: 0,
    dailyCdcGb: 0,
  };

  it('QBC has no gateway cost', () => {
    expect(calculate({ ...QBC, snapshotGb: 100 }).gatewayMonthlyCost).toBe(0);
  });

  it('QBC overhead is flat daily charge (Q-VAL-4)', () => {
    const r = calculate({ ...QBC, snapshotGb: 100 });
    expect(r.qbcOngoingOverheadDbuPerDay).toBe(QBC_OVERHEAD_PER_DAY);
    expect(r.qbcOngoingOverheadDbu).toBeCloseTo(QBC_OVERHEAD_PER_DAY * 30, 4);
  });

  it('QBC overhead scales with sourceActiveDaysPerMonth', () => {
    const r20 = calculate({ ...QBC, snapshotGb: 100, sourceActiveDaysPerMonth: 20 });
    const r30 = calculate({ ...QBC, snapshotGb: 100, sourceActiveDaysPerMonth: 30 });
    expect(r30.qbcOngoingOverheadDbu).toBeCloseTo(r20.qbcOngoingOverheadDbu * 1.5, 4);
  });

  it('QBC snapshot includes overhead + variable rows', () => {
    // 100 GB × 0.5M/GB × 1M = 50M rows → 10M-100M tier → 0.48 DBU/M × 50 = 24 + 0.81 overhead
    const r = calculate({ ...QBC, snapshotGb: 100 });
    const expectedSnapshotDbu = (QBC_OVERHEAD_PER_DAY + 0.48 * 50) * 1;
    expect(r.snapshotDbu).toBeCloseTo(expectedSnapshotDbu, 2);
  });

  it('QBC polling variable increases with daily change volume', () => {
    const small = calculate({ ...QBC, snapshotGb: 100, dailyCdcGb: 1 });
    const large = calculate({ ...QBC, snapshotGb: 100, dailyCdcGb: 1000 });
    expect(large.qbcPollingDbu).toBeGreaterThan(small.qbcPollingDbu);
  });

  it('QBC isEmpty check works — no result until data entered', () => {
    const r = calculate({ ...QBC });
    expect(r.qbcSnapshotRowsPerRun).toBe(0);
    expect(r.qbcPollingRowsPerRun).toBe(0);
  });
});
