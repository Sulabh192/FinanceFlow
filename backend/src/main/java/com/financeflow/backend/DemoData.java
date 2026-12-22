package com.financeflow.backend;

import java.math.BigDecimal;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.slf4j.*;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** All generated records are fictional and reproducible for the same startup date. */
@Component
@ConditionalOnProperty(name="financeflow.demo.enabled", havingValue="true")
class DemoData implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DemoData.class);
    private final AccountRepository accounts;
    private final CategoryRepository categories;
    private final TransactionRepository transactions;
    private final BudgetRepository budgets;
    DemoData(AccountRepository accounts, CategoryRepository categories, TransactionRepository transactions, BudgetRepository budgets) {
        this.accounts=accounts; this.categories=categories; this.transactions=transactions; this.budgets=budgets;
    }
    private static BigDecimal dollars(int value) { return BigDecimal.valueOf(value).setScale(2); }
    @Override @Transactional
    public void run(ApplicationArguments args) {
        // Never append demo data to an existing personal dataset.
        if (accounts.count() != 0 || categories.count() != 0 || transactions.count() != 0 || budgets.count() != 0) {
            log.info("Demo seed skipped: FinanceFlow tables already contain records."); return;
        }
        Account checking=accounts.save(new Account("Demo Checking", AccountType.CHECKING,dollars(2500)));
        Account savings=accounts.save(new Account("Demo Savings", AccountType.SAVINGS,dollars(4000)));
        Account cash=accounts.save(new Account("Demo Cash", AccountType.CASH,dollars(750)));
        Category salary=categories.save(new Category("Salary",Direction.INCOME));
        Category interest=categories.save(new Category("Interest",Direction.INCOME));
        Category housing=categories.save(new Category("Housing",Direction.EXPENSE));
        Category utilities=categories.save(new Category("Utilities",Direction.EXPENSE));

        String[] names={"Groceries","Dining","Transportation","Shopping","Entertainment","Healthcare","Other"};
        String[][] descriptions={
            {"Neighborhood market","Grocery store","Fresh produce"},
            {"Coffee shop","Lunch cafe","Takeout"},
            {"Transit fare","Fuel station","Parking"},
            {"Household supplies","Online order","Personal care"},
            {"Cinema tickets","Streaming service","Bookshop"},
            {"Pharmacy","Wellness supplies","Health copay"},
            {"Postage","Service fee","Miscellaneous"}
        };
        int[] min={400,350,300,450,300,500,200};
        int[] max={3400,2200,1800,3200,1900,2700,1400};
        List<Category> flexible=new ArrayList<>();
        for(String name:names) flexible.add(categories.save(new Category(name,Direction.EXPENSE)));

        LocalDate today=LocalDate.now();
        YearMonth current=YearMonth.from(today);
        LocalDate start=current.minusMonths(23).atDay(1);
        List<FinancialTransaction> rows=new ArrayList<>();
        List<Budget> limits=new ArrayList<>();
        for(YearMonth m=YearMonth.from(start); !m.isAfter(current); m=m.plusMonths(1)) {
            if (!m.atDay(1).isAfter(today)) {
                rows.add(new FinancialTransaction(m.atDay(1),dollars(1450),"Demo monthly rent", checking,housing));
                rows.add(new FinancialTransaction(m.atDay(1),dollars(2900),"Demo payroll",checking,salary));
                rows.add(new FinancialTransaction(m.atDay(1),dollars(4),"Demo savings interest",savings,interest));
            }
            if (!m.atDay(15).isAfter(today)) rows.add(new FinancialTransaction(m.atDay(15),dollars(2900),"Demo payroll",checking,salary));
            if (!m.atDay(8).isAfter(today)) rows.add(new FinancialTransaction(m.atDay(8),dollars(140),"Demo utility payment",checking,utilities));
            limits.add(new Budget(housing,m.atDay(1),dollars(1500)));
            limits.add(new Budget(utilities,m.atDay(1),dollars(180)));
            int[] planned={550,430,300,400,250,200,180};
            for(int i=0;i<flexible.size();i++) limits.add(new Budget(flexible.get(i),m.atDay(1),dollars(planned[i])));
        }
        Random random=new Random(42);
        long days=ChronoUnit.DAYS.between(start,today)+1;
        int[] weighted={0,0,0,1,1,1,2,2,3,4,5,6};
        while(rows.size()<5000) {
            int i=weighted[random.nextInt(weighted.length)];
            LocalDate date=start.plusDays(random.nextLong(days));
            int cents=random.nextInt(min[i],max[i]+1);
            String description="Demo "+descriptions[i][random.nextInt(descriptions[i].length)];
            Account account=random.nextInt(100)<2 ? cash : checking;
            rows.add(new FinancialTransaction(date,BigDecimal.valueOf(cents,2),description,account,flexible.get(i)));
        }
        rows.sort(Comparator.comparing(t -> t.date));
        transactions.saveAll(rows);
        budgets.saveAll(limits);
        log.info("FinanceFlow seeded {} fictional transactions and {} monthly budgets.",rows.size(),limits.size());
    }
}
