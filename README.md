# FinanceFlow

A full-stack personal finance analytics application that combines transaction management, predictive spending analysis, and business intelligence reporting. Built as a computer science portfolio project using fictional financial data.

![FinanceFlow dashboard preview](frontend/docs/dashboard-preview.png)

## Features

- **Financial dashboard:** income, expenses, net cash flow, savings rate, account balances, and category-level spending.
- **Transaction management:** create, edit, delete, search, and filter financial transactions through a React interface backed by REST APIs.
- **Budget tracking:** compare monthly spending against targets and identify categories at risk of overspending.
- **CSV import:** preview and validate up to 1,000 records, skip exact duplicates, and save valid batches transactionally in PostgreSQL.
- **Predictive insights:** compare spending forecasts against a moving-average baseline, evaluate historical prediction errors, and flag unusual expenses using category-specific historical data.
- **Business intelligence:** generate CSV exports for interactive Power BI reports with DAX measures and date/account filters.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, JavaScript, CSS, Vite, Lucide |
| Backend | Java 21, Spring Boot 3.5, Spring MVC, Spring Data JPA, Maven |
| Database | PostgreSQL 18, relational schema, SQL |
| Analytics | Python, pandas, NumPy, matplotlib, psycopg |
| Business intelligence | Power BI Desktop, Power Query, DAX |
| Testing | JUnit, Spring Boot Test, H2, Node.js test runner, Python unittest |
| Development | Git, IntelliJ IDEA, Windows PowerShell |

## Architecture

```mermaid
flowchart LR
    UI[React dashboard] -->|REST API| API[Spring Boot]
    API -->|JPA| DB[(PostgreSQL)]
    API -->|Refresh via ProcessBuilder| PY[Python analytics]
    DB -->|Read-only SQL| PY
    PY --> OUT[CSV, JSON and charts]
    OUT -->|Insights snapshot| API
    OUT -->|CSV import and refresh| BI[Power BI Desktop]
```

The application starts with 5,000 synthetic transactions and 216 monthly budgets when the database tables are empty. User-entered and imported records persist in PostgreSQL. Python reads the same database and produces a reporting snapshot; users can refresh it from the Insights page without starting a separate Python service.

### Data analysis

- Relational SQL joins, common table expressions, conditional aggregation, and window functions calculate monthly cash flow, spending trends, account balances, and budget performance.
- Forecasting compares least-squares linear regression against a trailing three-month average using chronological backtesting and mean absolute error (MAE).
- Category-level budget projections use historical spending and observed month-to-date expenses.
- Unusual expenses are flagged using an interquartile-range rule and historical category data. These flags are not verified fraud.
- Analytics checks data quality and reconciles totals before publishing reports.

## Run locally (Windows)

Prerequisites: JDK 21, PostgreSQL, Node.js (for example, 22.12+ or 24 LTS), Python 3 with pip, and Git. Power BI Desktop is optional. Maven is supplied through the wrapper.

### 1. Database

Install and start PostgreSQL. Connect with psql or pgAdmin and create an empty database:

```sql
CREATE DATABASE financeflow;
```

Use a local database role with privileges for this database and schema. Never add actual passwords to source control.

### 2. Install dependencies

From the repository root:

```powershell
cd analytics
py -m pip install -r requirements.txt
cd ..\frontend
npm.cmd ci
cd ..
```

### 3. Start the backend

In the first terminal, from the repository root:

```powershell
cd backend
# Set JAVA_HOME to your installed JDK 21 directory if needed.
$env:DB_URL = "jdbc:postgresql://localhost:5432/financeflow"
$env:DB_USER = "postgres"
$credential = Get-Credential -UserName $env:DB_USER -Message "Local PostgreSQL password"
$env:DB_PASSWORD = $credential.GetNetworkCredential().Password
$env:DEMO_DATA = "true"
.\mvnw.cmd spring-boot:run
```

Replace the database user with your own local role if different. The included Windows startup helper is also available as `backend/start-backend.cmd`. Wait for the server and demo seed to finish. Health endpoint: http://localhost:8080/api/health.

### 4. Start the frontend

Open another terminal in the repository root:

```powershell
cd frontend
npm.cmd run dev
```

Visit http://localhost:5173. Keep both terminals running. To generate predictive insights and report files, open **Insights → Refresh analytics**. Stop the servers using Ctrl+C.

### 5. Optional: Power BI

Refresh analytics first. The generated files are saved under `reports/analytics/`. Import the CSVs in Power BI Desktop and use the [report guide](reports/powerbi/README.md) and [DAX formulas](reports/powerbi/DAX-measures.txt).

The local PBIX file and generated reports are intentionally excluded from Git because they can contain user-entered records. A report can be recreated from the demo dataset following the guide.

## Selected API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /api/health | Health check |
| GET / POST | /api/transactions | List, filter, or create transactions |
| GET / PUT / DELETE | /api/transactions/{id} | Retrieve, update, or delete a transaction |
| GET | /api/accounts | Account list and balances |
| GET | /api/categories | Transaction categories |
| GET / POST | /api/budgets | Monthly budgets |
| GET | /api/analytics/summary | Financial KPIs |
| GET | /api/analytics/monthly | Cash flow over time |
| GET | /api/analytics/spending-by-category | Expense breakdown |
| GET | /api/insights | Latest predictive analytics snapshot |
| POST | /api/insights/refresh | Regenerate analytics |
| POST | /api/imports/transactions?preview=true | Validate multipart CSV without writing |
| POST | /api/imports/transactions?preview=false | Revalidate and import valid records |

See the [backend documentation](backend/README.md) for the core API contract and [CSV import guide](docs/PHASE6.md) for import details.

## Project structure

```text
FinanceFlow/
├── backend/         Spring Boot REST API, JPA entities and Java tests
├── frontend/        React interface and JavaScript tests
├── analytics/       SQL queries, Python models and analytics tests
├── data/            Example transaction CSV
├── docs/            Integration and feature documentation
└── reports/
    └── powerbi/     Report setup instructions and DAX formulas
```

## Testing

Final local verification on Windows, December 22, 2026:

| Suite | Result |
| --- | --- |
| Backend automated tests | 6 passed |
| Frontend automated tests | 5 passed |
| Python analytics automated tests | 6 passed |
| Frontend production build | Successful |

Total: **17 automated tests passed, zero failures**. The backend suite uses isolated H2 test databases. Additional CSV import and Insights integration checks were performed against a disposable PostgreSQL instance and browser in a separate development environment; see [Phase 5 verification](docs/PHASE5.md) and [Phase 6 verification](docs/PHASE6-TESTS.md).

Run from the respective directories:

```powershell
# backend/
.\mvnw.cmd test

# frontend/
npm.cmd test
npm.cmd run build

# analytics/
py -m unittest discover -s tests -v
```

## Scope and limitations

FinanceFlow is a local, single-user educational prototype, not a production banking platform. The demo dataset is synthetic; transactions can also be entered manually or imported from the documented CSV template. The app does not connect to banks or require a paid AI API. Forecasts are statistical estimates, and real-world predictive accuracy has not been established.

The local app is unauthenticated and must not be exposed publicly. A production version would require authentication, authorization, versioned database migrations, least-privilege access, and a more robust financial ledger. Power BI reports use refreshed CSV snapshots rather than a live connection.

## Author

Sulabh Pant — Computer Science, George Mason University.
