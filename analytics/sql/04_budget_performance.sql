-- LEFT JOIN preserves budgets even when the category has no spending.
WITH actual AS (
    SELECT category_id, date_trunc('month', transaction_date)::date AS month, SUM(amount) AS spent
    FROM financial_transactions WHERE transaction_date <= CURRENT_DATE GROUP BY 1,2
)
SELECT b.id AS budget_id, b.month_start AS month, b.category_id, c.name AS category,
       b.amount AS budget_amount, COALESCE(a.spent,0) AS spent,
       b.amount-COALESCE(a.spent,0) AS remaining,
       ROUND(100*COALESCE(a.spent,0)/NULLIF(b.amount,0),2) AS utilization_percent,
       CASE WHEN COALESCE(a.spent,0)>b.amount THEN 'OVER'
            WHEN COALESCE(a.spent,0)>=0.8*b.amount THEN 'NEAR_LIMIT' ELSE 'WITHIN' END AS status
FROM budgets b JOIN categories c ON c.id=b.category_id
LEFT JOIN actual a ON a.category_id=b.category_id AND a.month=b.month_start
WHERE b.month_start <= date_trunc('month',CURRENT_DATE)::date
ORDER BY b.month_start, c.name;
