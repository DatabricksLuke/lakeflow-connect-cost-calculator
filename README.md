# Lakeflow Connect Cost Calculator

A Databricks App that helps estimate the cost of Lakeflow Connect database connector pipelines. Enter your data size, table count, schedule, and cloud region to get a cost breakdown including gateway, managed ingestion, and initial snapshot costs.

## Prerequisites

- [Databricks CLI](https://docs.databricks.com/dev-tools/cli/install.html) installed and configured
- [Node.js](https://nodejs.org/) v18 or later
- A Databricks workspace with Apps enabled
- A SQL warehouse in your workspace

## Setup

### 1. Configure the bundle

Edit `databricks.yml` and replace the workspace host with your own:

```yaml
targets:
  default:
    workspace:
      host: https://<your-workspace>.cloud.databricks.com
```

### 2. Configure the app

Edit `app.yaml` and replace the warehouse ID with one from your workspace:

```yaml
env:
  - name: DATABRICKS_WAREHOUSE_ID
    value: "<your-warehouse-id>"
```

To find your warehouse ID: go to **SQL Warehouses** in your workspace, click on a warehouse, and copy the ID from the URL or connection details.

### 3. Authenticate the Databricks CLI

```bash
databricks auth login --host https://<your-workspace>.cloud.databricks.com
```

### 4. Install dependencies and build

```bash
npm install
npm run build
```

### 5. Deploy

```bash
databricks bundle deploy
```

### 6. Start the app

```bash
databricks apps deploy lfc-cost-calc \
  --source-code-path /Workspace/Users/<your-email>/.bundle/lfc-cost-calc/default/files
```

> Replace `<your-email>` with your Databricks user email.

### 7. Open the app

```bash
databricks apps get lfc-cost-calc
```

Look for the `url` field in the output and open it in your browser.

## Usage

1. Select your connector type (CDC Database or Query-Based)
2. Enter your data sizes, table count, and pipeline schedule
3. Choose your cloud and region
4. View the estimated monthly and annual costs with a full breakdown

## Notes

- Cost estimates are approximations based on observed billing data. Actual costs may vary.
- The free tier (100 DBUs/day) is automatically applied to combined gateway and serverless usage.
- For CDC connectors, gateway compute costs are billed to your cloud account separately — this calculator shows only the Databricks DBU costs.
