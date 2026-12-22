# FinanceFlow — Phase 2 backend

A local, single-user personal finance analytics REST API built with Java 21, Spring Boot, Maven, Spring Data JPA and PostgreSQL. Phase 2 includes the backend only; the React dashboard, CSV import, Python analytics, AI models, authentication and BI reports are future phases.

## Windows quick start (Sulabh's existing project)

1. Stop any other application using port 8080 (e.g., PlayerStats).
2. Download the ZIP into Downloads and extract it into `C:\Users\sulab\FinanceFlow` (not into its existing backend folder). The archive contains the `backend/` directory. After extraction the path should be `C:\Users\sulab\FinanceFlow\backend\pom.xml`.
3. Open PowerShell normally, not as administrator. Run:

```powershell
cd "$HOME\FinanceFlow\backend"
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
java -version
javac -version
.\mvnw.cmd -v
.\mvnw.cmd clean test
```

First run downloads Maven and Java dependencies; allow several minutes. These commands select Java 21 for this PowerShell session without changing Java 26 system-wide. Tests use an isolated H2 database, never your PostgreSQL database.

4. Set local database environment variables. The database `financeflow` and PostgreSQL service already exist. Enter the PostgreSQL password only in the prompt (don't share it or put it in Git).

```powershell
$env:DB_URL = "jdbc:postgresql://localhost:5432/financeflow"
$env:DB_USER = "postgres"
$credential = Get-Credential -UserName postgres -Message "Enter your local PostgreSQL password"
$env:DB_PASSWORD = $credential.GetNetworkCredential().Password
$env:DEMO_DATA = "true"
.\mvnw.cmd spring-boot:run
```

The local postgres superuser is used here only to simplify the initial development setup. Use a dedicated least-privilege database role for any shared/deployed version. The first launch creates tables and inserts 5,000 entirely synthetic transactions (rolling 24 calendar months), three demo accounts, 11 categories and 216 monthly budgets. Subsequent starts skip seeding if any one table contains data. No data is removed or reset automatically.

5. After "Started FinanceFlowApplication" and the demo seeding log, open these in your browser:

- http://localhost:8080/api/health
- http://localhost:8080/api/transactions?size=5
- http://localhost:8080/api/analytics/summary
- http://localhost:8080/api/analytics/monthly
- http://localhost:8080/api/analytics/spending-by-category
- http://localhost:8080/api/budgets

The root URL / is not a UI yet. JSON at the endpoints is expected.

Stop with Ctrl+C in the running terminal. To remove password variables from this shell afterward:

```powershell
Remove-Item Env:DB_PASSWORD -ErrorAction SilentlyContinue
Remove-Variable credential -ErrorAction SilentlyContinue
```

### IntelliJ IDEA

- **File → Open**, select `C:\Users\sulab\FinanceFlow\backend\pom.xml`, then **Open as Project** and trust it.
- **File → Project Structure → Project SDK**: choose installed Eclipse Temurin 21 (add the JDK directory if needed). Language level = 21.
- Maven window: click reload projects and allow dependencies to resolve. In Settings → Build, Execution, Deployment → Build Tools → Maven, use the Maven wrapper or bundled Maven; set the Maven importer/runner JDK to 21 if prompted.
- Easiest first launch: use the PowerShell steps above; keep IntelliJ open for editing. Environment variables configured in PowerShell do not automatically propagate to a separately launched IntelliJ process.
- Optional IDE launch: run `FinanceFlowApplication.main` with a local run configuration containing DB_URL, DB_USER, DB_PASSWORD and DEMO_DATA. Never share that configuration or commit secrets; prefer the prompted shell approach.

## Troubleshooting

- **Password authentication failed:** re-enter your local PostgreSQL password; do not share it.
- **Connection refused:** check `Get-Service *postgres*` and start the service if stopped.
- **Port 8080 already in use:** set `$env:SERVER_PORT = "8081"` before starting and change URLs accordingly.
- **Java compilation errors:** check `java -version`, `javac -version`, and `.\mvnw.cmd -v` all indicate Java 21.
- **No Maven command installed:** the included Maven wrapper downloads the configured Maven version.
- **No demo data:** seed only runs on completely empty FinanceFlow tables; check logs. Set DEMO_DATA=false to avoid inserting fixtures into any future personal database. Never delete existing tables just to seed demo data.
- **Root shows 404:** visit an /api route; frontend isn't included.

## API contract

JSON only. All amounts are positive decimal USD amounts except signed opening balances, net cash flow, remaining budget and account balances. Direction comes from the linked category. Dates are ISO YYYY-MM-DD; budget months YYYY-MM. Data is single-user, no bank API, no external AI API.

| Method | Route | Purpose |
|---|---|---|
| GET | /api/health | API liveness |
| GET, POST | /api/accounts | List and create accounts |
| GET, PUT, DELETE | /api/accounts/{id} | Read, update, delete account |
| GET, POST | /api/categories | List and create categories |
| GET, PUT, DELETE | /api/categories/{id} | Read, update, delete category |
| GET, POST | /api/transactions | Paginated/filterable list and create |
| GET, PUT, DELETE | /api/transactions/{id} | Read, update, delete transaction |
| GET, POST | /api/budgets | Current/specific month list and create |
| GET, PUT, DELETE | /api/budgets/{id} | Read, update, delete budget |
| GET | /api/analytics/summary | Income, expenses, net, savings rate, count |
| GET | /api/analytics/monthly | Ordered monthly income/expenses, including zero months |
| GET | /api/analytics/spending-by-category | Expense breakdown and percentages |

Transaction filters (optional): from, to, accountId, categoryId, direction (INCOME or EXPENSE), page (zero-based), size (1–200). Sort = date descending, ID descending. Returned envelope: items, page, size, totalElements, totalPages.

Analytics accepts inclusive from/to bounds (up to 60 calendar months). Defaults: month-to-date for summary and category spending; last 12 calendar months including current partial month for monthly. Budgets accept ?month=YYYY-MM (default current month).

### Request examples (POST and PUT use the same bodies)

Account:
```json
{"name":"Personal Checking","type":"CHECKING","openingBalance":1200.00}
```
Account types: CHECKING, SAVINGS, CASH, CREDIT_CARD. Credit card opening balances can be negative. Transfers and payment reconciliation are not modeled.

Category:
```json
{"name":"Freelance","direction":"INCOME"}
```

Transaction (get actual IDs from GET /api/accounts and /api/categories; use today's date or earlier):
```json
{"date":"2025-01-12","amount":24.95,"description":"Example grocery purchase","accountId":1,"categoryId":5}
```

Budget (choose an EXPENSE category ID):
```json
{"categoryId":5,"month":"2025-01","amount":450.00}
```

POST creates (201), GET/PUT succeed (200), DELETE succeeds (204). Invalid input returns 400, missing ID 404, duplicate or referenced record 409. Account/category deletion is restricted while referenced. A category's direction cannot change while a transaction or budget references it. Accounts and categories have unique names (category uniqueness is name + direction); budgets are unique per category/month. Names are case-sensitive.

## Analytics definitions

- Income and expenses = sums by category direction.
- Net cash flow = income − expenses.
- Savings rate = net cash flow ÷ income × 100, rounded to 2 decimals; zero when income is zero.
- Account balance = opening balance + all income − all expenses.
- Category share = category expenses ÷ all expenses × 100; rounded values may not sum to exactly 100%.
- Budget remaining = target − category expenses during month; negative means over budget.
- Budget utilization = category expenses ÷ target × 100.
- Monthly metrics respect the exact requested date range (first and last months may be partial).

## Source layout

- `FinanceFlowApplication`: application entry point.
- `Account`, `Category`, `FinancialTransaction`, `Budget`: relational JPA entities.
- `Repositories`: database access interfaces and filtering.
- `FinanceService`: transaction management, validation rules, analytics.
- `FinanceController`: REST endpoints.
- `ApiModels`, `ApiErrors`: validated request models, response DTOs and structured errors.
- `DemoData`: deterministic fictional seed generator relative to first startup date.
- `src/test`: API integration tests with H2 and fixture count/idempotency tests.

## Testing and security

```powershell
.\mvnw.cmd clean verify
```

The app is intentionally an unauthenticated localhost prototype (binds 127.0.0.1 and allows the future local React dev origin only). Do not expose it to a public network or enter real bank details. PostgreSQL credentials are read from the process environment. Hibernate ddl-auto=update is convenient for local development, not a production migration strategy. Use versioned migrations, DB-level checks, authentication/authorization, least-privilege DB credentials, transaction reconciliation, and PostgreSQL integration testing before deployment. Analytics loads the matching rows for aggregation, which is fine for the demo scale; SQL-side aggregation is a future optimization.

The demo intentionally contains fictional income and expenses, not investment or financial advice. It is designed for dashboard and data-analysis practice, not as an accounting ledger.

## Git

From the root `C:\Users\sulab\FinanceFlow`:

```powershell
git status
git add backend
git diff --cached --stat
git commit -m "Implement FinanceFlow Spring Boot backend"
```

Review staged files before committing; do not commit credentials or IDE configurations. The backend's .gitignore excludes local build outputs, IDE metadata and .env files.
