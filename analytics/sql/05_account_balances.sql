-- Account balances including accounts without any transactions.
SELECT a.id AS account_id, a.name AS account, a.type AS account_type,
       a.opening_balance,
       COALESCE(SUM(t.amount) FILTER (WHERE c.direction='INCOME'),0) AS income,
       COALESCE(SUM(t.amount) FILTER (WHERE c.direction='EXPENSE'),0) AS expenses,
       a.opening_balance + COALESCE(SUM(CASE WHEN c.direction='INCOME' THEN t.amount
                                           WHEN c.direction='EXPENSE' THEN -t.amount ELSE 0 END),0) AS balance
FROM accounts a LEFT JOIN financial_transactions t
    ON t.account_id=a.id AND t.transaction_date <= CURRENT_DATE
LEFT JOIN categories c ON c.id=t.category_id
GROUP BY a.id,a.name,a.type,a.opening_balance ORDER BY a.id;
