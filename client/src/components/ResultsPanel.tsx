import type { CalculatorResult } from '@/lib/calculator';
import { Card, CardContent, CardHeader, CardTitle } from '@databricks/appkit-ui/react';
import { BreakdownDetails } from './BreakdownDetails';

interface ResultsPanelProps {
  result: CalculatorResult | null;
}

function fmtCurrency(n: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.ceil(n));
}

export function ResultsPanel({ result }: ResultsPanelProps) {
  // For QBC: show empty state only until the user has entered actual data volumes.
  // For CDC: always show (the gateway runs regardless of data volume).
  const isCdc = result?.connectorType === 'cdc_database';
  const isEmpty = !result || (
    !isCdc && result.qbcSnapshotRowsPerRun === 0 && result.dailyCdcGb === 0
  );
  const hasSnapshot = result && result.snapshotMonthlyCost > 0;
  // True when all recurring ingestion cost is covered by the free tier promotion
  const fullyFree = result && result.discountedOngoingMonthly === 0 && result.ongoingMonthly > 0;

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base uppercase tracking-wide text-muted-foreground">
          Estimated Cost
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {isEmpty ? (
          <p className="text-sm text-muted-foreground">
            Enter your data volumes to see an estimate.
          </p>
        ) : (
          <>
            {/* Ongoing monthly cost */}
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-1">
                Monthly cost (recurring)
              </p>
              {fullyFree ? (
                <>
                  <p className="text-3xl font-bold text-green-600 dark:text-green-400">
                    $0
                    <span className="text-base font-normal text-muted-foreground"> / month</span>
                  </p>
                  <p className="mt-1 text-sm font-medium text-green-600 dark:text-green-400">
                    ✓ Fully covered by the free DBU promotion
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Standard rate without promotion: {fmtCurrency(result.ongoingMonthly)} / month
                  </p>
                </>
              ) : (
                <>
                  <p className="text-3xl font-bold text-foreground">
                    {fmtCurrency(result.discountedOngoingMonthly)}
                    <span className="text-base font-normal text-muted-foreground"> / month</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {fmtCurrency(result.ongoingMonthly)} / month without free tier
                  </p>
                  {result.monthlySavings > 0 && (
                    <p className="mt-1.5 text-sm font-medium text-green-600 dark:text-green-400">
                      ✓ {fmtCurrency(result.monthlySavings)}/month saved from free tier
                    </p>
                  )}
                </>
              )}
            </div>

            {/* QBC only: one-time snapshot cost */}
            {hasSnapshot && (
              <>
                <hr className="border-border" />
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-1">
                    Initial snapshot (one-time)
                  </p>
                  <p className="text-2xl font-bold text-foreground">
                    {fmtCurrency(result.snapshotMonthlyCost)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Billed once for the initial full load — not a recurring cost
                  </p>
                </div>
              </>
            )}

            <hr className="border-border" />

            {/* Breakdown */}
            <BreakdownDetails result={result} />

            <p className="text-xs text-muted-foreground leading-relaxed">
              Estimates only. Actual costs depend on workspace configuration, data patterns, and
              applicable discounts.
              {result.connectorType === 'cdc_database' && ' Gateway compute costs are not eligible for the free DBU promotion.'}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
