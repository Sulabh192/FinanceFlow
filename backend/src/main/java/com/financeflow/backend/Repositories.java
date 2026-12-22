package com.financeflow.backend;

import org.springframework.data.jpa.repository.*;
import java.time.LocalDate;
import java.util.List;

interface AccountRepository extends JpaRepository<Account, Long> {}
interface CategoryRepository extends JpaRepository<Category, Long> {}
interface TransactionRepository extends JpaRepository<FinancialTransaction, Long>, JpaSpecificationExecutor<FinancialTransaction> {
    @EntityGraph(attributePaths = {"account", "category"})
    List<FinancialTransaction> findByDateBetween(LocalDate from, LocalDate to);
    @EntityGraph(attributePaths = {"account", "category"})
    List<FinancialTransaction> findByAccountId(Long accountId);
    boolean existsByAccountId(Long accountId);
    boolean existsByCategoryId(Long categoryId);
}
interface BudgetRepository extends JpaRepository<Budget, Long> {
    @EntityGraph(attributePaths = "category")
    List<Budget> findByMonthStartOrderById(LocalDate monthStart);
    boolean existsByCategoryId(Long categoryId);
}
