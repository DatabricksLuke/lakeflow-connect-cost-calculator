import { useState, useMemo } from 'react';
import { calculate, DEFAULT_INPUTS } from '@/lib/calculator';
import type { CalculatorInput } from '@/lib/calculator';
import { InputPanel } from '@/components/InputPanel';
import { ResultsPanel } from '@/components/ResultsPanel';

function CostExplainer({ connectorType }: { connectorType: 'cdc_database' | 'query_based' }) {
  const isCdc = connectorType === 'cdc_database';

  return (
    <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm space-y-3">
      {isCdc ? (
        <>
          <p className="font-semibold text-foreground">How CDC pricing works</p>
          <p className="text-muted-foreground leading-relaxed">
            A CDC pipeline keeps a live copy of your database in Databricks by reading the database's
            transaction log. There are two types of cost:
          </p>
          <ul className="space-y-2 text-muted-foreground">
            <li className="flex gap-2">
              <span className="text-foreground font-medium shrink-0">Gateway (24/7):</span>
              <span>
                A small agent runs continuously on your cloud account to capture changes as they happen,
                including the initial full load. This is billed by the hour regardless of how much data
                changes. Cost depends on your cloud provider.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-foreground font-medium shrink-0">Serverless ingestion:</span>
              <span>
                Databricks processes the staged changes and writes them to your Delta tables. Cost
                scales with how much data changes, how many tables the pipeline manages, and how
                often it runs. Running every 5 minutes costs significantly more than once a day.
                The first 100 DBUs per day are free.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-foreground font-medium shrink-0">Initial snapshot:</span>
              <span>
                The first run copies all existing data into Databricks. This is a one-time serverless
                cost that scales with the total size of your data and number of tables.
              </span>
            </li>
          </ul>
        </>
      ) : (
        <>
          <p className="font-semibold text-foreground">How query based connector pricing works</p>
          <p className="text-muted-foreground leading-relaxed">
            A query based connector periodically queries your source database to find what changed,
            then writes new or updated rows into Databricks. There is no gateway. Everything runs
            serverlessly inside Databricks.
          </p>
          <ul className="space-y-2 text-muted-foreground">
            <li className="flex gap-2">
              <span className="text-foreground font-medium shrink-0">Daily pipeline overhead:</span>
              <span>
                Each day the pipeline is active, there's a fixed overhead cost of about 0.81 DBUs
                regardless of how much data moves. This covers the compute needed to connect to your
                source and coordinate the sync. The first 100 DBUs per day are free.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-foreground font-medium shrink-0">Variable rows cost:</span>
              <span>
                On top of the daily overhead, you pay for the rows actually read and written. The
                more data that changes between syncs, the higher this cost. If very little changes
                day to day, this component is near zero.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-foreground font-medium shrink-0">Initial snapshot:</span>
              <span>
                The first sync copies all existing data. This is billed once based on how many rows
                are read — larger tables cost more for the initial load.
              </span>
            </li>
          </ul>
        </>
      )}
    </div>
  );
}

function App() {
  const [inputs, setInputs] = useState<CalculatorInput>(DEFAULT_INPUTS);

  const result = useMemo(() => calculate(inputs), [inputs]);

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Lakeflow Connect Cost Calculator
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Estimate the monthly cost of a Lakeflow Connect pipeline for database connectors.
          </p>
        </div>

        <CostExplainer connectorType={inputs.connectorType} />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          <InputPanel inputs={inputs} onChange={setInputs} />
          <ResultsPanel result={result} />
        </div>

        <p className="text-xs text-muted-foreground text-center">
          Questions? Reach out on Slack to{' '}
          <a href="mailto:luke.smith@databricks.com" className="underline hover:text-foreground">
            luke.smith@databricks.com
          </a>
          {' · '}v3.0
        </p>
      </div>
    </div>
  );
}

export default App;
