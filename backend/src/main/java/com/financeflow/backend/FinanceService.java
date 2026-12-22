package com.financeflow.backend;

import static com.financeflow.backend.ApiModels.*;
import java.math.*;
import java.time.*;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class FinanceService {
    static final BigDecimal ZERO = new BigDecimal("0.00");
    private final AccountRepository accounts;
    private final CategoryRepository categories;
    private final TransactionRepository transactions;
    private final BudgetRepository budgets;

    FinanceService(AccountRepository accounts, CategoryRepository categories, TransactionRepository transactions, BudgetRepository budgets) {
        this.accounts = accounts; this.categories = categories; this.transactions = transactions; this.budgets = budgets;
    }

    static ResponseStatusException bad(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
    static ResponseStatusException missing(String kind, long id) { return new ResponseStatusException(HttpStatus.NOT_FOUND, kind + " " + id + " not found"); }
    static ResponseStatusException conflict(String message) { return new ResponseStatusException(HttpStatus.CONFLICT, message); }
    Account account(long id) { return accounts.findById(id).orElseThrow(() -> missing("Account", id)); }
    Category category(long id) { return categories.findById(id).orElseThrow(() -> missing("Category", id)); }
    FinancialTransaction transaction(long id) { return transactions.findById(id).orElseThrow(() -> missing("Transaction", id)); }
    Budget budget(long id) { return budgets.findById(id).orElseThrow(() -> missing("Budget", id)); }

    static BigDecimal percent(BigDecimal numerator, BigDecimal denominator) {
        return denominator.signum() == 0 ? ZERO : numerator.multiply(BigDecimal.valueOf(100)).divide(denominator, 2, RoundingMode.HALF_UP);
    }
    static BigDecimal money(BigDecimal value) { return value.setScale(2, RoundingMode.UNNECESSARY); }
    static YearMonth month(String value) {
        try { YearMonth m = YearMonth.parse(value); if (m.getYear() < 1 || m.getYear() > 9999) throw bad("Invalid year"); return m; }
        catch (DateTimeParseException ex) { throw bad("Month must be YYYY-MM"); }
    }
    static void checkRange(LocalDate from, LocalDate to) {
        if (from.isAfter(to)) throw bad("from must not be after to");
        if (ChronoUnit.MONTHS.between(YearMonth.from(from), YearMonth.from(to)) > 59) throw bad("Date range may span at most 60 calendar months");
    }
    private AccountView accountView(Account a) {
        BigDecimal balance = a.openingBalance;
        for (FinancialTransaction t : transactions.findByAccountId(a.id)) {
            balance = t.category.direction == Direction.INCOME ? balance.add(t.amount) : balance.subtract(t.amount);
        }
        return new AccountView(a.id, a.name, a.type, a.openingBalance, balance);
    }
    static CategoryView categoryView(Category c) { return new CategoryView(c.id, c.name, c.direction); }
    static TransactionView transactionView(FinancialTransaction t) {
        return new TransactionView(t.id, t.date, t.amount, t.description, t.account.id, t.account.name, t.category.id, t.category.name, t.category.direction);
    }

    @Transactional(readOnly=true)
    public List<AccountView> accounts() { return accounts.findAll(Sort.by("id")).stream().map(this::accountView).toList(); }
    @Transactional(readOnly=true)
    public AccountView getAccount(long id) { return accountView(account(id)); }
    public AccountView createAccount(AccountInput input) {
        return accountView(accounts.save(new Account(input.name().trim(), input.type(), money(input.openingBalance()))));
    }
    public AccountView updateAccount(long id, AccountInput input) {
        Account a = account(id); a.name = input.name().trim(); a.type = input.type(); a.openingBalance = money(input.openingBalance());
        return accountView(a);
    }
    public void deleteAccount(long id) {
        Account a = account(id);
        if (transactions.existsByAccountId(id)) throw conflict("Account contains transactions");
        accounts.delete(a);
    }

    @Transactional(readOnly=true)
    public List<CategoryView> categories() { return categories.findAll(Sort.by("name", "id")).stream().map(FinanceService::categoryView).toList(); }
    @Transactional(readOnly=true)
    public CategoryView getCategory(long id) { return categoryView(category(id)); }
    public CategoryView createCategory(CategoryInput input) { return categoryView(categories.save(new Category(input.name().trim(), input.direction()))); }
    public CategoryView updateCategory(long id, CategoryInput input) {
        Category c = category(id);
        if (c.direction != input.direction() && (transactions.existsByCategoryId(id) || budgets.existsByCategoryId(id))) {
            throw conflict("Cannot change direction of a category in use");
        }
        c.name = input.name().trim(); c.direction = input.direction(); return categoryView(c);
    }
    public void deleteCategory(long id) {
        Category c = category(id);
        if (transactions.existsByCategoryId(id) || budgets.existsByCategoryId(id)) throw conflict("Category is in use");
        categories.delete(c);
    }

    @Transactional(readOnly=true)
    public PageView<TransactionView> listTransactions(LocalDate from, LocalDate to, Long accountId, Long categoryId,
                                                      Direction direction, int page, int size) {
        if (page < 0 || size < 1 || size > 200) throw bad("page must be nonnegative; size must be 1–200");
        if (from != null && to != null) checkRange(from, to);
        Specification<FinancialTransaction> spec = (root, query, cb) -> {
            var predicates = new ArrayList<jakarta.persistence.criteria.Predicate>();
            if (from != null) predicates.add(cb.greaterThanOrEqualTo(root.<LocalDate>get("date"), from));
            if (to != null) predicates.add(cb.lessThanOrEqualTo(root.<LocalDate>get("date"), to));
            if (accountId != null) predicates.add(cb.equal(root.get("account").get("id"), accountId));
            if (categoryId != null) predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            if (direction != null) predicates.add(cb.equal(root.get("category").get("direction"), direction));
            return cb.and(predicates.toArray(jakarta.persistence.criteria.Predicate[]::new));
        };
        Page<FinancialTransaction> result = transactions.findAll(spec, PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "date", "id")));
        return new PageView<>(result.getContent().stream().map(FinanceService::transactionView).toList(),
                result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }
    @Transactional(readOnly=true)
    public TransactionView getTransaction(long id) { return transactionView(transaction(id)); }
    public TransactionView createTransaction(TransactionInput input) {
        return transactionView(transactions.save(new FinancialTransaction(input.date(), money(input.amount()), input.description().trim(),
                account(input.accountId()), category(input.categoryId()))));
    }
    public TransactionView updateTransaction(long id, TransactionInput input) {
        FinancialTransaction t = transaction(id);
        t.date = input.date(); t.amount = money(input.amount()); t.description = input.description().trim();
        t.account = account(input.accountId()); t.category = category(input.categoryId()); return transactionView(t);
    }
    public void deleteTransaction(long id) { transactions.delete(transaction(id)); }

    private Category expenseCategory(long id) {
        Category c = category(id);
        if (c.direction != Direction.EXPENSE) throw bad("Only expense categories can have budgets");
        return c;
    }
    private BudgetView budgetView(Budget b, Map<Long,BigDecimal> spending) {
        BigDecimal spent = spending.getOrDefault(b.category.id, ZERO);
        return new BudgetView(b.id, b.category.id, b.category.name, YearMonth.from(b.monthStart).toString(),
                b.amount, spent, b.amount.subtract(spent), percent(spent,b.amount));
    }
    private BudgetView budgetView(Budget b) {
        YearMonth m = YearMonth.from(b.monthStart);
        return budgetView(b, expenseAmounts(transactions.findByDateBetween(m.atDay(1), m.atEndOfMonth())));
    }
    @Transactional(readOnly=true)
    public List<BudgetView> budgets(String month) {
        YearMonth m = month(month);
        Map<Long,BigDecimal> spending = expenseAmounts(transactions.findByDateBetween(m.atDay(1), m.atEndOfMonth()));
        return budgets.findByMonthStartOrderById(m.atDay(1)).stream().map(b -> budgetView(b,spending)).toList();
    }
    @Transactional(readOnly=true)
    public BudgetView getBudget(long id) { return budgetView(budget(id)); }
    public BudgetView createBudget(BudgetInput input) {
        return budgetView(budgets.save(new Budget(expenseCategory(input.categoryId()), month(input.month()).atDay(1), money(input.amount()))));
    }
    public BudgetView updateBudget(long id, BudgetInput input) {
        Budget b = budget(id);
        b.category = expenseCategory(input.categoryId()); b.monthStart = month(input.month()).atDay(1); b.amount = money(input.amount());
        return budgetView(b);
    }
    public void deleteBudget(long id) { budgets.delete(budget(id)); }

    private static class Totals {
        BigDecimal income = ZERO, expenses = ZERO;
        void add(FinancialTransaction t) {
            if (t.category.direction == Direction.INCOME) income = income.add(t.amount);
            else expenses = expenses.add(t.amount);
        }
        BigDecimal net() { return income.subtract(expenses); }
    }
    private static Map<Long,BigDecimal> expenseAmounts(List<FinancialTransaction> items) {
        Map<Long,BigDecimal> amounts = new HashMap<>();
        items.stream().filter(t -> t.category.direction == Direction.EXPENSE)
            .forEach(t -> amounts.merge(t.category.id, t.amount, BigDecimal::add));
        return amounts;
    }
    @Transactional(readOnly=true)
    public Summary summary(LocalDate from, LocalDate to) {
        checkRange(from,to);
        List<FinancialTransaction> items = transactions.findByDateBetween(from,to);
        Totals totals = new Totals(); items.forEach(totals::add);
        return new Summary(from,to,totals.income,totals.expenses,totals.net(),percent(totals.net(),totals.income),items.size());
    }
    @Transactional(readOnly=true)
    public List<MonthTotals> monthly(LocalDate from, LocalDate to) {
        checkRange(from,to);
        Map<YearMonth,Totals> byMonth = new TreeMap<>();
        for (YearMonth m = YearMonth.from(from), end = YearMonth.from(to); !m.isAfter(end); m = m.plusMonths(1)) byMonth.put(m,new Totals());
        transactions.findByDateBetween(from,to).forEach(t -> byMonth.get(YearMonth.from(t.date)).add(t));
        return byMonth.entrySet().stream().map(e -> new MonthTotals(e.getKey().toString(),e.getValue().income,e.getValue().expenses,e.getValue().net())).toList();
    }
    @Transactional(readOnly=true)
    public List<CategorySpending> spending(LocalDate from, LocalDate to) {
        checkRange(from,to);
        List<FinancialTransaction> items = transactions.findByDateBetween(from,to);
        Map<Long,BigDecimal> amounts = expenseAmounts(items);
        Map<Long,String> names = new HashMap<>(); items.forEach(t -> names.put(t.category.id,t.category.name));
        BigDecimal total = amounts.values().stream().reduce(ZERO,BigDecimal::add);
        return amounts.entrySet().stream().map(e -> new CategorySpending(e.getKey(),names.get(e.getKey()),e.getValue(),percent(e.getValue(),total)))
                .sorted(Comparator.comparing(CategorySpending::amount).reversed().thenComparing(CategorySpending::categoryId)).toList();
    }
}
