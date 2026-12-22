package com.financeflow.backend;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties={"financeflow.demo.enabled=true","spring.datasource.url=jdbc:h2:mem:financeflow_demo;MODE=PostgreSQL;DB_CLOSE_DELAY=-1"})
@ActiveProfiles("test")
class DemoDataTest {
    @Autowired DemoData data;
    @Autowired AccountRepository accounts;
    @Autowired CategoryRepository categories;
    @Autowired TransactionRepository transactions;
    @Autowired BudgetRepository budgets;
    @Test void seedsAndDoesNotDuplicate() {
        assertThat(accounts.count()).isEqualTo(3);
        assertThat(categories.count()).isEqualTo(11);
        assertThat(transactions.count()).isEqualTo(5000);
        assertThat(budgets.count()).isEqualTo(216);
        data.run(new DefaultApplicationArguments());
        assertThat(transactions.count()).isEqualTo(5000);
        assertThat(budgets.count()).isEqualTo(216);
    }
}
