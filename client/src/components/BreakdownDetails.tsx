import type { CalculatorResult } from '@/lib/calculator';
import { useState } from 'react';

interface BreakdownDetailsProps {
  result: CalculatorResult;
}

function fmtMoney(n: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

function fmtN(n: number, decimals = 2) {
  if (n % 1 === 0) return n.toLocaleString();
  return parseFloat(n.toFixed(decimals)).toLocaleString(undefined, { maximumFractionDigits: decimals });
}

function pct(part: number, total: number) {
  if (total === 0) return '0%';
  return `${Math.round((part / total) * 100)}%`;
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1fr_auto] gap-4 py-0.5 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono whitespace-nowrap">{value}</span>
    </div>
  );
}

function Section({ title, cost, pctOfTotal, children }: {
  title: string;
  cost?: number;
  pctOfTotal?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-semibold">{title}</span>
        {cost !== undefined && (
          <span className="text-sm font-semibold">
            {fmtMoney(cost)}{' '}
            {pctOfTotal && <span className="text-xs font-normal text-muted-foreground">({pctOfTotal})</span>}
          </span>
        )}
      </div>
      <div className="pl-3 border-l-2 border-muted space-y-0.5">
        {children}
      </div>
    </div>
  );
}

export function BreakdownDetails({ result }: BreakdownDetailsProps) {
  const [open, setOpen] = useState(false);

  const {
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
    snapshotMonthlyCost,
    qbcOngoingOverheadDbuPerDay,
    qbcOngoingOverheadDbu,
    qbcOverheadMonthlyCost,
    qbcSnapshotRowsPerRun,
    qbcSnapshotVolumeLabel,
    qbcPollingRowsPerRun,
    qbcPollingVolumeLabel,
    qbcVariableDbuPerPollingRun,
    qbcPollingDbu,
    qbcPollingMonthlyCost,
    ingestionDbu,
    gatewayDbuPerDay,
    gatewayDbuPerMonth,
    serverlessDbuPrice,
    classicDbuPrice,
    freeDbus,
    freeGatewayDbu,
    freeRemainingAfterGateway,
    discountedGatewayDbu,
    numGateways,
    daysPerMonth,
    sourceActiveDaysPerMonth,
    gatewayMonthlyCost,
    discountedIngestionDbu,
    originalMonthly,
    discountedMonthly,
    ongoingMonthly,
    discountedOngoingMonthly,
    monthlySavings,
  } = result;

  const isCdc = connectorType === 'cdc_database';

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-sm text-primary hover:underline"
      >
        <span className="text-xs">{open ? '▾' : '▸'}</span>
        View full calculation
      </button>

      {open && (
        <div className="mt-4 space-y-5">

          {/* GATEWAY — CDC only */}
          {isCdc && (
            <Section
              title="Gateway compute"
              cost={gatewayMonthlyCost}
              pctOfTotal={pct(gatewayMonthlyCost, originalMonthly)}
            >
              <Row label="DBUs per gateway per day" value={`${fmtN(gatewayDbuPerDay)} DBUs`} />
              <Row
                label="Total gateway DBUs / month"
                value={`${fmtN(gatewayDbuPerDay)} × ${daysPerMonth} days × ${numGateways} gateway${numGateways !== 1 ? 's' : ''} = ${fmtN(gatewayDbuPerMonth)} DBUs`}
              />
              <Row
                label="Gateway cost (before free tier)"
                value={`${fmtN(gatewayDbuPerMonth)} DBUs × $${classicDbuPrice}/DBU (classic) = ${fmtMoney(gatewayMonthlyCost)}`}
              />
            </Section>
          )}

          {/* SNAPSHOT */}
          {snapshotDbu > 0 && (
            <Section
              title="Initial snapshot (one-time)"
              cost={snapshotMonthlyCost}
              pctOfTotal={pct(snapshotMonthlyCost, originalMonthly)}
            >
              {isCdc ? (
                <>
                  <Row
                    label="Rows in snapshot"
                    value={`${fmtN(cdcSnapshotMRows, 2)}M rows (${cdcSnapshotVolumeLabel})`}
                  />
                  <Row
                    label="Snapshot DBUs"
                    value={`Single long run × ${totalSnapshotRuns} snapshot${totalSnapshotRuns !== 1 ? 's' : ''} = ${fmtN(snapshotDbu)} DBUs`}
                  />
                </>
              ) : (
                <>
                  <Row
                    label="Rows in snapshot"
                    value={`${fmtN(qbcSnapshotRowsPerRun / 1_000_000, 2)}M rows (${qbcSnapshotVolumeLabel})`}
                  />
                  <Row
                    label="Snapshot DBUs"
                    value={`(${fmtN(qbcOngoingOverheadDbuPerDay, 2)} overhead + variable rows) × ${totalSnapshotRuns} run${totalSnapshotRuns !== 1 ? 's' : ''} = ${fmtN(snapshotDbu)} DBUs`}
                  />
                </>
              )}
              <Row
                label="Snapshot cost"
                value={`${fmtN(snapshotDbu)} DBUs × $${serverlessDbuPrice}/DBU (serverless) = ${fmtMoney(snapshotMonthlyCost)}`}
              />
            </Section>
          )}

          {/* CDC SERVERLESS — combined CT + SLOT */}
          {isCdc && (() => {
            const totalDbuPerDay = cdcCtDbuPerDay + cdcSlotDbuPerDay;
            const totalDbu = cdcCtDbu + cdcSlotDbu;
            const totalCost = cdcCtMonthlyCost + cdcSlotMonthlyCost;
            return (
              <Section
                title="Managed ingestion"
                cost={totalCost}
                pctOfTotal={pct(totalCost, originalMonthly)}
              >
                <Row
                  label="Daily change volume"
                  value={`${fmtN(dailyCdcMRows, 2)}M rows/day (${cdcVolumeRateLabel})`}
                />
                <Row
                  label="Schedule"
                  value={`${fmtN(runsPerDay, 1)} runs/day × ${tablesPerPipeline} tables`}
                />
                <Row
                  label="DBUs per day"
                  value={`${fmtN(cdcCtDbuPerDay, 2)} pipeline overhead + ${fmtN(cdcSlotDbuPerDay, 2)} data movement = ${fmtN(totalDbuPerDay, 2)} DBUs/day`}
                />
                <Row
                  label="Total DBUs"
                  value={`${fmtN(totalDbuPerDay, 2)} × ${sourceActiveDaysPerMonth} days = ${fmtN(totalDbu)} DBUs`}
                />
                <Row
                  label="Ingestion cost"
                  value={`${fmtN(totalDbu)} DBUs × $${serverlessDbuPrice}/DBU = ${fmtMoney(totalCost)}`}
                />
              </Section>
            );
          })()}

          {/* QBC DAILY OVERHEAD — QBC only */}
          {!isCdc && (
            <Section
              title="Daily pipeline overhead"
              cost={qbcOverheadMonthlyCost}
              pctOfTotal={pct(qbcOverheadMonthlyCost, originalMonthly)}
            >
              <Row
                label="Overhead per day"
                value={`${fmtN(qbcOngoingOverheadDbuPerDay, 2)} DBUs/day`}
              />
              <Row
                label="Total overhead DBUs"
                value={`${fmtN(qbcOngoingOverheadDbuPerDay, 2)} × ${sourceActiveDaysPerMonth} days = ${fmtN(qbcOngoingOverheadDbu)} DBUs`}
              />
              <Row
                label="Overhead cost"
                value={`${fmtN(qbcOngoingOverheadDbu)} DBUs × $${serverlessDbuPrice}/DBU = ${fmtMoney(qbcOverheadMonthlyCost)}`}
              />
            </Section>
          )}

          {/* POLLING RUNS (variable) — QBC only */}
          {!isCdc && qbcPollingDbu > 0 && (
            <Section
              title="Polling runs (variable rows)"
              cost={qbcPollingMonthlyCost}
              pctOfTotal={pct(qbcPollingMonthlyCost, originalMonthly)}
            >
              <Row
                label="Changed rows per run"
                value={`${fmtN(qbcPollingRowsPerRun / 1_000_000, 3)}M rows/run (${qbcPollingVolumeLabel})`}
              />
              <Row
                label="Variable DBUs per run"
                value={`${fmtN(qbcVariableDbuPerPollingRun, 3)} DBUs/run`}
              />
              <Row
                label="Runs per month"
                value={`${fmtN(runsPerDay, 0)}/day × ${sourceActiveDaysPerMonth} days = ${fmtN(runsPerMonth, 0)} runs`}
              />
              <Row
                label="Total variable DBUs"
                value={`${fmtN(qbcVariableDbuPerPollingRun, 3)} × ${fmtN(runsPerMonth, 0)} runs = ${fmtN(qbcPollingDbu)} DBUs`}
              />
              <Row
                label="Variable cost"
                value={`${fmtN(qbcPollingDbu)} DBUs × $${serverlessDbuPrice}/DBU = ${fmtMoney(qbcPollingMonthlyCost)}`}
              />
            </Section>
          )}

          {/* FREE TIER DISCOUNT */}
          <Section title="Free DBU promotion">
            <Row
              label="Free tier"
              value={`100 DBU/day × ${daysPerMonth} days = ${fmtN(freeDbus, 0)} DBUs total`}
            />
            {isCdc && (
              <Row
                label="Applied to gateway"
                value={`min(${fmtN(gatewayDbuPerMonth)}, ${fmtN(freeDbus, 0)}) = ${fmtN(freeGatewayDbu)} free DBUs → ${fmtN(discountedGatewayDbu)} billable gateway DBUs`}
              />
            )}
            <Row
              label="Remaining free DBUs for serverless"
              value={`${fmtN(freeDbus, 0)} − ${fmtN(freeGatewayDbu)} = ${fmtN(freeRemainingAfterGateway)} DBUs`}
            />
            <Row
              label="Billable serverless DBUs"
              value={`max(0, ${fmtN(ingestionDbu)} − ${fmtN(freeRemainingAfterGateway)}) = ${fmtN(discountedIngestionDbu)} DBUs`}
            />
            <Row
              label="Monthly saving"
              value={fmtMoney(monthlySavings)}
            />
          </Section>

          {/* TOTALS */}
          <div className="pt-3 border-t space-y-1.5">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Ongoing monthly (standard)</span>
              <span className="font-semibold">{fmtMoney(ongoingMonthly)} / month</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Ongoing monthly (with free tier)</span>
              <span className="font-semibold text-green-600 dark:text-green-400">{fmtMoney(discountedOngoingMonthly)} / month</span>
            </div>
            <div className="flex justify-between text-sm pt-1 border-t">
              <span className="text-muted-foreground">First month total (includes snapshot)</span>
              <span className="font-semibold">{fmtMoney(discountedMonthly)}</span>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
