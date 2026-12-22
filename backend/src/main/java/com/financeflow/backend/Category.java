package com.financeflow.backend;

import jakarta.persistence.*;

@Entity
@Table(name = "categories", uniqueConstraints = @UniqueConstraint(columnNames = {"name", "direction"}))
public class Category {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(nullable = false, length = 80) String name;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10) Direction direction;
    protected Category() {}
    Category(String name, Direction direction) { this.name = name; this.direction = direction; }
}
