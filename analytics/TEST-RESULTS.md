# Validation — 2026-12-20

- Six Python unittest cases passed. Covered invalid data and duplicate IDs, historical month selection, model comparison, insufficient data, forecast floor, category-specific outliers and budget risk.
- Five SQL queries executed against temporary PostgreSQL 18.4, initialized by the Phase 2 Spring Boot JAR. All 5,000 generated transactions were analyzed and SQL/Pandas totals reconciled. Nine current-month budget risks produced.
- All CSV, JSON, Markdown and PNG reports generated successfully; charts visually inspected. Temporary DB and server stopped after the check.
- Test dataset generated on 2026-12-20 gave $3,736.50 MTD expenses and $4,441.42 projected full-month expenses. Linear regression selected with MAE $206.98 vs trailing-mean MAE $221.73 across six validation months. No anomalies flagged; a unit test independently verified that intentionally unusual expenses are flagged. Four categories already or projected over budget.
- Tested in Linux with Python 3.12.16, pandas 2.2.3, NumPy 2.3.5, Matplotlib 3.10.8 and psycopg 3.3.10. Your Windows/Python 3.14 installation has not been directly executed; compatible current Python libraries were installed successfully in your terminal.
- User's existing seed data was generated on a different date, so local results are expected to differ. No user data was accessed or changed.
