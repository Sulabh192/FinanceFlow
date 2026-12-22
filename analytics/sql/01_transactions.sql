-- Transaction fact table with descriptive dimensions. One row per transaction.
SELECT t.id AS transaction_id, t.transaction_date, t.description, t.amount,
       c.id AS category_id, c.name AS category, c.direction,
       a.id AS account_id, a.name AS account, a.type AS account_type
FROM financial_transactions AS t
JOIN categories AS c ON c.id = t.category_id
JOIN accounts AS a ON a.id = t.account_id
WHERE t.transaction_date <= CURRENT_DATE
ORDER BY t.transaction_date, t.id;
