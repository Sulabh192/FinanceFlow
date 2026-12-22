package com.financeflow.backend;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class ApiModels {
    private ApiModels() {}

    public record AccountInput(@NotBlank @Size(max=80) String name, @NotNull AccountType type,
                              @NotNull @Digits(integer=13, fraction=2) BigDecimal openingBalance) {}
    public record AccountView(Long id, String name, AccountType type, BigDecimal openingBalance, BigDecimal balance) {}
    public record CategoryInput(@NotBlank @Size(max=80) String name, @NotNull Direction direction) {}
    public record CategoryView(Long id, String name, Direction direction) {}
    public record TransactionInput(@NotNull @PastOrPresent LocalDate date,
                                   @NotNull @DecimalMin("0.01") @Digits(integer=13, fraction=2) BigDecimal amount,
                                   @NotBlank @Size(max=150) String description,
                                   @NotNull @Positive Long accountId, @NotNull @Positive Long categoryId) {}
    public record TransactionView(Long id, LocalDate date, BigDecimal amount, String description,
                                  Long accountId, String accountName, Long categoryId, String categoryName,
                                  Direction direction) {}
    public record BudgetInput(@NotNull @Positive Long categoryId,
                              @NotBlank @Pattern(regexp="[0-9]{4}-(0[1-9]|1[0-2])") String month,
                              @NotNull @DecimalMin("0.01") @Digits(integer=13, fraction=2) BigDecimal amount) {}
    public record BudgetView(Long id, Long categoryId, String categoryName, String month, BigDecimal amount,
                             BigDecimal spent, BigDecimal remaining, BigDecimal utilizationPercent) {}
    public record PageView<T>(List<T> items, int page, int size, long totalElements, int totalPages) {}
    public record Summary(LocalDate from, LocalDate to, BigDecimal income, BigDecimal expenses,
                          BigDecimal netCashFlow, BigDecimal savingsRatePercent, long transactionCount) {}
    public record MonthTotals(String month, BigDecimal income, BigDecimal expenses, BigDecimal netCashFlow) {}
    public record CategorySpending(Long categoryId, String category, BigDecimal amount, BigDecimal percent) {}
}
