package com.financeflow.backend;

import static com.financeflow.backend.ApiModels.*;
import jakarta.validation.Valid;
import java.time.*;
import java.util.*;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173"})
public class FinanceController {
    private final FinanceService service;
    FinanceController(FinanceService service) { this.service = service; }

    @GetMapping("/health")
    Map<String,String> health() { return Map.of("status","UP","application","FinanceFlow"); }

    @GetMapping("/accounts") List<AccountView> accounts() { return service.accounts(); }
    @GetMapping("/accounts/{id}") AccountView account(@PathVariable long id) { return service.getAccount(id); }
    @PostMapping("/accounts") @ResponseStatus(HttpStatus.CREATED) AccountView newAccount(@Valid @RequestBody AccountInput body) { return service.createAccount(body); }
    @PutMapping("/accounts/{id}") AccountView updateAccount(@PathVariable long id,@Valid @RequestBody AccountInput body) { return service.updateAccount(id,body); }
    @DeleteMapping("/accounts/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) void deleteAccount(@PathVariable long id) { service.deleteAccount(id); }

    @GetMapping("/categories") List<CategoryView> categories() { return service.categories(); }
    @GetMapping("/categories/{id}") CategoryView category(@PathVariable long id) { return service.getCategory(id); }
    @PostMapping("/categories") @ResponseStatus(HttpStatus.CREATED) CategoryView newCategory(@Valid @RequestBody CategoryInput body) { return service.createCategory(body); }
    @PutMapping("/categories/{id}") CategoryView updateCategory(@PathVariable long id,@Valid @RequestBody CategoryInput body) { return service.updateCategory(id,body); }
    @DeleteMapping("/categories/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) void deleteCategory(@PathVariable long id) { service.deleteCategory(id); }

    @GetMapping("/transactions")
    PageView<TransactionView> transactions(
        @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
        @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to,
        @RequestParam(required=false) Long accountId, @RequestParam(required=false) Long categoryId,
        @RequestParam(required=false) Direction direction,
        @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="25") int size) {
        return service.listTransactions(from,to,accountId,categoryId,direction,page,size);
    }
    @GetMapping("/transactions/{id}") TransactionView transaction(@PathVariable long id) { return service.getTransaction(id); }
    @PostMapping("/transactions") @ResponseStatus(HttpStatus.CREATED) TransactionView newTransaction(@Valid @RequestBody TransactionInput body) { return service.createTransaction(body); }
    @PutMapping("/transactions/{id}") TransactionView updateTransaction(@PathVariable long id,@Valid @RequestBody TransactionInput body) { return service.updateTransaction(id,body); }
    @DeleteMapping("/transactions/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) void deleteTransaction(@PathVariable long id) { service.deleteTransaction(id); }

    @GetMapping("/budgets") List<BudgetView> budgets(@RequestParam(required=false) String month) { return service.budgets(month == null ? YearMonth.now().toString() : month); }
    @GetMapping("/budgets/{id}") BudgetView budget(@PathVariable long id) { return service.getBudget(id); }
    @PostMapping("/budgets") @ResponseStatus(HttpStatus.CREATED) BudgetView newBudget(@Valid @RequestBody BudgetInput body) { return service.createBudget(body); }
    @PutMapping("/budgets/{id}") BudgetView updateBudget(@PathVariable long id,@Valid @RequestBody BudgetInput body) { return service.updateBudget(id,body); }
    @DeleteMapping("/budgets/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) void deleteBudget(@PathVariable long id) { service.deleteBudget(id); }

    @GetMapping("/analytics/summary") Summary summary(
        @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
        @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate end = to == null ? LocalDate.now() : to;
        return service.summary(from == null ? end.withDayOfMonth(1) : from, end);
    }
    @GetMapping("/analytics/monthly") List<MonthTotals> monthly(
        @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
        @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate end = to == null ? LocalDate.now() : to;
        return service.monthly(from == null ? end.minusMonths(11).withDayOfMonth(1) : from,end);
    }
    @GetMapping("/analytics/spending-by-category") List<CategorySpending> spending(
        @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
        @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate end = to == null ? LocalDate.now() : to;
        return service.spending(from == null ? end.withDayOfMonth(1) : from,end);
    }
}
