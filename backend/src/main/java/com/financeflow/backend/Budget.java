package com.financeflow.backend;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "budgets", uniqueConstraints = @UniqueConstraint(columnNames = {"category_id", "month_start"}))
public class Budget {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @ManyToOne(fetch = FetchType.EAGER, optional = false) @JoinColumn(name = "category_id", nullable = false) Category category;
    @Column(name = "month_start", nullable = false) LocalDate monthStart;
    @Column(nullable = false, precision = 15, scale = 2) BigDecimal amount;
    protected Budget() {}
    Budget(Category category, LocalDate monthStart, BigDecimal amount) {
        this.category = category; this.monthStart = monthStart; this.amount = amount;
    }
}
