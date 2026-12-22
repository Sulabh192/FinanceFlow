# FinanceFlow Phase 5 — integrated predictive insights

## Install incremental update

This ZIP is a patch for your existing Phase 2–4 project, not a new application. Stop the frontend and backend terminals with Ctrl+C before extracting. No database tables or data are deleted, recreated or migrated by this patch. Other project files, dependencies, and your existing start-backend.cmd remain unchanged.

Back up local edits before applying the patch. Two previously delivered files are replaced: frontend/src/App.jsx (tab and page routing) and analytics/financeflow_analytics.py (publish insights.json atomically). Added files: InsightsController.java, Insights.jsx, insights.css and this document. The patch does not replace package.json or pom.xml.

```powershell
cd "$HOME\FinanceFlow"
Expand-Archive -Path "$HOME\Downloads\FinanceFlow-Phase5.zip" -DestinationPath "$HOME\FinanceFlow" -Force
```

Open two terminals:

**Backend**
```powershell
cd "$HOME\FinanceFlow\backend"
.\start-backend.cmd
```
Enter the PostgreSQL password.

**Frontend**
```powershell
cd "$HOME\FinanceFlow\frontend"
npm.cmd run dev
```

Open http://localhost:5173/#insights. Click **Refresh analytics**. The dashboard reads your latest saved Phase 4 snapshot and runs the analytics directly when refreshed. You do not need a third terminal or another service. You may still run run-analytics.cmd manually for troubleshooting and to generate report files.

## How it works

1. React sends GET /api/insights to Spring Boot. The response is either status: missing or status: ready with report. The UI shows the snapshot timestamp.
2. The Refresh analytics button sends POST /api/insights/refresh. The controller uses Java ProcessBuilder to invoke exactly the local Python analytics module with a fixed output directory. It passes the existing database connection settings through the child process environment, not through command arguments or browser requests.
3. Python reads the same PostgreSQL database in a repeatable-read read-only transaction, runs analytics and generates reports in reports/analytics. The final JSON is atomically published after chart/report generation succeeds.
4. The backend returns the new report JSON. React displays spending projection, chronological model evaluation, budget risk, anomalous transactions and data coverage.
5. The controller prevents concurrent refresh requests (409) and stops a child that takes longer than 90 seconds. The previous valid snapshot stays available on refresh failure. The page displays errors and preserves prior report data.

Current monthly figures are snapshots, not streaming values. Refresh after you edit transactions or budgets. Forecasts are estimates; anomaly flags are not confirmed fraud.

## Troubleshooting

- 404 on /api/insights: restart the backend after applying the patch.
- Could not launch Python: verify py --version and py -c "import pandas,numpy,matplotlib,psycopg".
- Analytics script failed: run cd "$HOME\FinanceFlow\analytics"; .\run-analytics.cmd to view the Python error. Check PostgreSQL credentials and service.
- Alternate Python path: before running the backend, set $env:FINANCEFLOW_PYTHON="C:\path\to\python.exe". This is an executable path, not a command string with arguments.
- Project location: backend launched from backend/ or project root is automatically detected. If launching from another working directory, set $env:FINANCEFLOW_ROOT="$HOME\FinanceFlow".
- This integration supports ordinary PostgreSQL JDBC URLs such as jdbc:postgresql://localhost:5432/financeflow (no advanced JDBC query parameters).
- If using a changed backend port, configure frontend FINANCEFLOW_BACKEND_URL as described in Phase 3.

## Local development only

The process bridge exposes only a fixed local script; no client-supplied shell commands, credentials, file paths or model parameters are accepted. The application remains unauthenticated on loopback and must not be publicly exposed. A production deployment would need proper authentication, authorization, queued analytics jobs, service accounts, stricter resource limits, secure secret management, and audit logging. This is predictive/statistical analytics, not a generative AI service.

## Verification commands on your PC

```powershell
# backend, in the backend folder with JDK 21 selected
.\mvnw.cmd clean test
# frontend, in the frontend folder
npm.cmd run build
# analytics, in the analytics folder
py -m unittest discover -s tests -v
```

## Verification performed (2026-12-20)

- Compiled the added Java controller with Temurin JDK 21 against the original backend JAR dependencies and launched the updated Spring application.
- React production build passed (Vite 7.2.2).
- All six existing Python tests passed after the atomic-publish change.
- Live Spring/Vite/PostgreSQL 18.4 integration: no-report state; POST refresh calling Python; persisted GET report; 5,000 seeded records; temporary outlier added through REST raised the report count to 5,001 and was detected; deletion restored 5,000; simultaneous refresh rejected with 409.
- Chromium end-to-end: Insights navigation, forecast, model evaluation, budget risk, anomaly list, refresh button and success state; responsive viewport checked with screenshots; no JavaScript errors. Wide tables scroll horizontally on small screens.
- Tests used a disposable database and did not touch your Windows installation. Maven clean verification and Windows py-launcher integration were not executed directly; use the verification commands above if desired.
