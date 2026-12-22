-- CTE + conditional aggregation + window functions.
-- Calendar spine preserves months without transactions.
WITH bounds AS (
    SELECT COALESCE(date_trunc('month', MIN(transaction_date)), date_trunc('month', CURRENT_DATE)) AS first_month
    FROM financial_transactions WHERE transaction_date <= CURRENT_DATE
), months AS (
    SELECT generate_series(first_month, date_trunc('month', CURRENT_DATE), interval '1 month')::date AS month
    FROM bounds
), totals AS (
    SELECT date_trunc('month', t.transaction_date)::date AS month,
           SUM(t.amount) FILTER (WHERE c.direction = 'INCOME') AS income,
           SUM(t.amount) FILTER (WHERE c.direction = 'EXPENSE') AS expenses,
           COUNT(*) AS transaction_count
    FROM financial_transactions t JOIN categories c ON c.id = t.category_id
    WHERE t.transaction_date <= CURRENT_DATE
    GROUP BY 1
), cash_flow AS (
    SELECT m.month, COALESCE(t.income, 0) AS income, COALESCE(t.expenses, 0) AS expenses,
           COALESCE(t.transaction_count, 0) AS transaction_count,
           m.month = date_trunc('month', CURRENT_DATE)::date AS partial_month
    FROM months m LEFT JOIN totals t USING (month)
)
SELECT month, income, expenses, income-expenses AS net_cash_flow,
       CASE WHEN income > 0 THEN ROUND(100*(income-expenses)/income,2) END AS savings_rate_percent,
       transaction_count, partial_month,
       LAG(expenses) OVER (ORDER BY month) AS prior_month_expenses,
       CASE WHEN NOT partial_month THEN ROUND(100*(expenses-LAG(expenses) OVER (ORDER BY month))
            / NULLIF(LAG(expenses) OVER (ORDER BY month),0),2) END AS expense_mom_percent,
       ROUND(AVG(expenses) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW),2) AS rolling_3_month_expenses
FROM cash_flow ORDER BY month;
