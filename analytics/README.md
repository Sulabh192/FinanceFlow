# FinanceFlow — Phase 4: SQL and predictive analytics

This extends the existing Java/React/PostgreSQL project. It reads the actual local FinanceFlow database, runs five reusable PostgreSQL SQL queries, validates/reconciles the data in Pandas, trains and evaluates a simple spending model in NumPy, detects transaction outliers and generates CSV, JSON, Markdown and Matplotlib reports. It does **not** modify your database or change your backend/frontend.

## Windows installation

Download FinanceFlow-Analytics.zip to Downloads, then run:

```powershell
Expand-Archive -Path "$HOME\Downloads\FinanceFlow-Analytics.zip" -DestinationPath "$HOME\FinanceFlow"
cd "$HOME\FinanceFlow\analytics"
py -m unittest discover -s tests -v
.\run-analytics.cmd
```

Enter the same PostgreSQL password used for the backend when prompted (characters are hidden). Credentials are never saved to source or reports.

You already installed the four required Python packages. If you use this on a fresh computer, run:

```powershell
py -m pip install -r requirements.txt
```

The PostgreSQL service must be running. Spring Boot and React may remain open, but neither is required for the analytics script once your tables are populated. Optional connection overrides: DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD. Default: localhost:5432/financeflow, postgres user. Password is prompted if DB_PASSWORD is not set.

## Find the reports

```powershell
explorer "$HOME\FinanceFlow\reports\analytics"
```

| File | Use |
|---|---|
| summary.md | Human-readable results and model evaluation |
| insights.json | Structured output for a future React Insights view |
| transactions.csv | Joined transaction-level data for BI |
| monthly_cash_flow.csv | Monthly KPIs, lag and rolling averages |
| category_trends.csv | Categories, totals, ranks, percentage shares |
| account_balances.csv | Opening balances and calculated balances |
| budget_performance.csv | Actual vs planned and budget status |
| budget_risk.csv | Projected category expenses and risk flags |
| unusual_transactions.csv | Statistical anomaly alerts; headers only when none flagged |
| monthly_cash_flow.png | Monthly expense/income chart and forecast marker |
| budget_outlook.png | Actual and projected spending vs budget; skipped if no current budgets |

Reports are snapshots; rerun the script after transactions change. Output files are ignored by Git by default because they may include user-entered financial records. Share only synthetic, reviewed examples if desired. The output directory can be overridden with `py -m financeflow_analytics --output "C:\some\other\folder"`.

## SQL techniques you can explain in interviews

- 01: INNER JOIN combines transactions with category and account dimensions.
- 02: CTEs, generate_series, conditional SUM, LAG, three-month rolling AVG and cash-flow calculations.
- 03: CROSS JOIN makes zero-spend categories visible, LEFT JOIN attaches facts, DENSE_RANK and windowed SUM calculate category ranks/shares.
- 04: LEFT JOIN preserves budgets with zero spending, CASE classifies budget utilization.
- 05: LEFT JOIN and conditional aggregation preserve accounts with no transactions.

Open the sql/ folder in IntelliJ. You may run the files directly in psql (for example, from the analytics directory):
```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -d financeflow -f sql/02_monthly_cash_flow.sql
```
All queries are SELECT-only. The Python connection also enforces a repeatable-read, read-only transaction. Dataframes use the database schema directly; totals are reconciled against a separate Pandas computation before any new reports are produced.

## Predictive model and analytics definitions

- Forecast: compare linear least-squares regression (NumPy polyfit) against trailing-three-month average. Train on up to the latest 12 completed months at each prediction, excluding current month and earliest available month (which may be partial). Chronological rolling-origin backtesting uses up to six historical validation periods, minimum four prior training months. Mean absolute error (MAE) = average absolute difference between historical predicted and actual dollar spending. Choose lower MAE (ties favor baseline). Require at least six completed months; final projected full-month expense cannot be less than known current-month spending.
- Budget risk: use mean spending for each category across previous three fully covered months, floored at actual current spend. Flag already-over, projected-over, near-limit (at least 80%), within or insufficient history. Model assumptions are simple; future expenses may differ, and a budget forecast is not a promise.
- Anomaly detection: identify current-month expenses above Q3 + 1.5 × IQR from that category’s previous six months of transactions. Require at least 20 historical transactions; no history or no outliers means no flags. An outlier is not necessarily fraud or a mistake.
- Data quality: detect invalid dates, directions, IDs, nonpositive amounts and repeated transaction IDs; stop if data cannot be reconciled. SQL amounts use PostgreSQL numeric precision; statistical models use floating-point numbers, rounded for presentation.
- Current-month values are month-to-date. Month-over-month expense change is suppressed for the partial current month.
- No paid AI API, bank API, or external data source is used. This is a small, transparent statistical/predictive analytics implementation, not a generative AI assistant. The default data is synthetic; model quality on real finances is not established.

## Project roadmap

Phase 4 produces local report files; it does not yet add the React Insights view, automated refresh, CSV imports or a Power BI report. CSV/JSON outputs give those later phases a convenient interface.

## Verification

Run `py -m unittest discover -s tests -v` from analytics/. See TEST-RESULTS.md.
