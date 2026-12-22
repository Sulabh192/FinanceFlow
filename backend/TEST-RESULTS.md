# Phase 2 verification

Verified in a temporary Linux workspace on 2026-12-18, using Temurin JDK 21.0.13.1 and Maven 3.9.11.

## Maven build

Command: `mvn clean verify`

Result: **BUILD SUCCESS**. Java 21 source and tests compiled; executable Spring Boot JAR packaged. The deliverable ZIP contains source and Maven wrapper (not the generated JAR or target directory).

| Suite | Tests | Failures | Errors |
|---|---:|---:|---:|
| FinanceApiTest | 5 | 0 | 0 |
| DemoDataTest | 1 | 0 | 0 |
| Total | 6 | 0 | 0 |

Tests cover: account balances, cash flow, expense breakdown, monthly series, overspent budget calculations, transaction CRUD, filters/pagination, validation errors, conflicting references, unique budgets, empty-period behavior, seed record counts and repeated seed execution. Test database = isolated H2 with PostgreSQL mode. A subclass mock maker is configured so test execution does not require the default inline mock maker to attach a JVM agent.

## Real PostgreSQL 18.4 smoke test

Initialized a temporary PostgreSQL 18.4 database named financeflow and started the packaged Spring Boot JAR against it. Verified:

- Health status UP.
- 5,000 transactions; pagination returned the requested five items.
- Three accounts and 11 categories.
- Nine current-month budgets (216 budgets were seeded over 24 months).
- Summary totals returned successfully.
- 12 monthly series entries returned successfully.
- Spending by category returned successfully.

Example generated month-to-date summary (fictional; as of 2026-12-18): income $5,804.00, expenses $3,243.81, net cash flow $2,560.19, savings rate 44.11%, 121 transactions. Seed data varies with the date it is first generated. The temporary database and application were stopped after the smoke check.

The user's Windows computer, PostgreSQL credentials, Maven wrapper execution on Windows and IntelliJ launch were not directly tested. Follow the README and verify locally. There is no public deployment, authentication, real bank integration or frontend in Phase 2.
