# FinanceFlow — Phase 6: CSV import and Power BI reporting

## Installation (Windows)

This incremental patch requires the working Phase 5 application. It adds two Java classes, a React import screen, an example CSV, and Power BI reporting instructions. It replaces only the existing frontend `src/App.jsx`; any personal changes to that file should be backed up first. Your PostgreSQL database, existing startup scripts, Python model, and previous transactions are not replaced.

1. Stop the backend and frontend with Ctrl+C in their terminals.
2. In PowerShell, run:

    ```powershell
    cd "$HOME\FinanceFlow"
    Copy-Item ".\frontend\src\App.jsx" ".\frontend\src\App.jsx.phase5-backup"
    Expand-Archive -Path "$HOME\Downloads\FinanceFlow-Phase6.zip" -DestinationPath "$HOME\FinanceFlow" -Force
    ```

3. Start the backend from your first terminal:

    ```powershell
    cd "$HOME\FinanceFlow\backend"
    .\start-backend.cmd
    ```

    Enter the PostgreSQL password when prompted. If using IntelliJ instead, reload Maven and use the same Java 21 and database environment variables as Phase 5.

4. Use a second terminal for the frontend:

    ```powershell
    cd "$HOME\FinanceFlow\frontend"
    npm.cmd run dev
    ```

5. Open http://localhost:5173 and select **Import data** in the sidebar.

## CSV import

Download the template from the import screen. It uses existing account and category names. Alternatively open `data/financeflow-import-example.csv`; this sample assumes the original demo accounts/categories.

- Required exact column order: `date,description,amount,account,category,direction`.
- UTF-8 CSV, comma-separated. Quoted descriptions may contain commas and double quotes (escaped by doubling them).
- Dates are ISO YYYY-MM-DD and cannot be in the future.
- Amounts must be positive USD values with up to two decimal places. Income/expense is defined by the direction.
- Existing account and category names are case-sensitive; category direction must match.
- Limits: 1 MB, 1,000 data records per file.

Select the file and click **Preview and validate**. A preview does not write anything to the database. Invalid records must be corrected before importing. Duplicates are skipped using exact date, description, amount, account and category matches (including duplicates within the same upload). The commit revalidates the file in a database transaction before saving. Legitimate identical transactions can still be entered individually with the existing form.

Click **Import N transactions** only when ready to create the records. Click **View transactions** to confirm the result. Use **Insights → Refresh analytics** to regenerate analytics/CSV exports after any changes.

This is a local portfolio application, not a live bank connector. It accepts this specific template, not arbitrary statement layouts; there is no automatic bank statement mapping, currency conversion, or multi-user authentication. Concurrent imports on one running backend are serialized; duplicates from other writers/manual entry are not prevented by a database uniqueness constraint. Use fictional data only in public reports.

## Power BI

See `reports/powerbi/README.md` and `reports/powerbi/DAX-measures.txt` for report construction. These are setup assets, not a completed .pbix file. Power BI Desktop is installed and the actual report is created on your Windows computer.

## API

`POST /api/imports/transactions?preview=true` accepts multipart form field `file`.
It returns counts (`readyRows`, `duplicateRows`, `invalidRows`, `importedRows`) and per-record status with messages. Use `preview=false` to request an import. Invalid data blocks all writes, with status BLOCKED; structurally invalid CSV returns HTTP 400.

Example PowerShell command (preview only; uses Windows curl.exe):

```powershell
curl.exe -F "file=@$HOME/FinanceFlow/data/financeflow-import-example.csv" "http://localhost:8080/api/imports/transactions?preview=true"
```

## Resume-oriented skills demonstrated

Java REST API development, multipart upload, robust CSV parsing, validation, duplicate handling, transactional persistence, PostgreSQL, React data import UX, Python analytics and business intelligence report preparation.
