"""Read-only database connector. Password is prompted, never written to disk."""
from pathlib import Path
from getpass import getpass
import os
import pandas as pd
import psycopg

SQL_DIR=Path(__file__).resolve().parent / "sql"
QUERIES={
    "transactions":"01_transactions.sql",
    "monthly_cash_flow":"02_monthly_cash_flow.sql",
    "category_trends":"03_category_trends.sql",
    "budget_performance":"04_budget_performance.sql",
    "account_balances":"05_account_balances.sql",
}

def load_snapshot():
    password=os.environ.get("DB_PASSWORD")
    if password is None:
        password=getpass("Enter PostgreSQL password (not displayed): ")
    with psycopg.connect(host=os.getenv("DB_HOST","localhost"),
                         port=int(os.getenv("DB_PORT","5432")),
                         dbname=os.getenv("DB_NAME","financeflow"),
                         user=os.getenv("DB_USER") or "postgres",
                         password=password, connect_timeout=8) as conn:
        # Single consistent, read-only snapshot even while the web app is running.
        with conn.cursor() as cur:
            cur.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
            cur.execute("SELECT CURRENT_DATE")
            today=cur.fetchone()[0]
            tables={}
            for key,file in QUERIES.items():
                cur.execute((SQL_DIR/file).read_text(encoding="utf-8"))
                cols=[c.name for c in cur.description]
                tables[key]=pd.DataFrame(cur.fetchall(),columns=cols)
            return today,tables
