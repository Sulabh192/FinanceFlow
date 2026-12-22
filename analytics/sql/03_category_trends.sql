-- Category-level spend, rank and share by month.
-- Cross join creates zero-spend rows for each expense category/month.
WITH months AS (
    SELECT generate_series(
        COALESCE(date_trunc('month', MIN(transaction_date)), date_trunc('month', CURRENT_DATE)),
        date_trunc('month', CURRENT_DATE), interval '1 month')::date AS month
    FROM financial_transactions WHERE transaction_date <= CURRENT_DATE
), spending AS (
    SELECT date_trunc('month',transaction_date)::date AS month, category_id,
           SUM(amount) AS spent, COUNT(*) AS transaction_count
    FROM financial_transactions
    WHERE transaction_date <= CURRENT_DATE
    GROUP BY 1,2
), category_months AS (
    SELECT m.month, c.id AS category_id, c.name AS category,
           COALESCE(s.spent,0) AS spent, COALESCE(s.transaction_count,0) AS transaction_count
    FROM months m CROSS JOIN categories c
    LEFT JOIN spending s ON s.month=m.month AND s.category_id=c.id
    WHERE c.direction='EXPENSE'
)
SELECT month, category_id, category, spent, transaction_count,
       ROUND(100*spent/NULLIF(SUM(spent) OVER (PARTITION BY month),0),2) AS share_percent,
       DENSE_RANK() OVER (PARTITION BY month ORDER BY spent DESC) AS spend_rank,
       LAG(spent) OVER (PARTITION BY category_id ORDER BY month) AS prior_month_spent
FROM category_months ORDER BY month, spend_rank, category;
