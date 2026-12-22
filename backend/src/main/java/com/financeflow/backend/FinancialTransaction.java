package com.financeflow.backend;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "financial_transactions", indexes = {
    @Index(name = "idx_tx_date", columnList = "transaction_date"),
    @Index(name = "idx_tx_account_date", columnList = "account_id,transaction_date"),
    @Index(name = "idx_tx_category_date", columnList = "category_id,transaction_date")
})
public class FinancialTransaction {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(name = "transaction_date", nullable = false) LocalDate date;
    @Column(nullable = false, precision = 15, scale = 2) BigDecimal amount;
    @Column(nullable = false, length = 150) String description;
    @ManyToOne(fetch = FetchType.EAGER, optional = false) @JoinColumn(name = "account_id", nullable = false) Account account;
    @ManyToOne(fetch = FetchType.EAGER, optional = false) @JoinColumn(name = "category_id", nullable = false) Category category;
    protected FinancialTransaction() {}
    FinancialTransaction(LocalDate date, BigDecimal amount, String description, Account account, Category category) {
        this.date = date; this.amount = amount; this.description = description;
        this.account = account; this.category = category;
    }
}
