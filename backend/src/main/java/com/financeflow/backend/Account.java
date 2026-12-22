package com.financeflow.backend;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "accounts", uniqueConstraints = @UniqueConstraint(columnNames = "name"))
public class Account {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(nullable = false, length = 80) String name;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) AccountType type;
    @Column(nullable = false, precision = 15, scale = 2) BigDecimal openingBalance;
    protected Account() {}
    Account(String name, AccountType type, BigDecimal openingBalance) {
        this.name = name; this.type = type; this.openingBalance = openingBalance;
    }
}
