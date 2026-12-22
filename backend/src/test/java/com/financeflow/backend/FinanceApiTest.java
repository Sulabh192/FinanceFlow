package com.financeflow.backend;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.util.Map;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class FinanceApiTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired TransactionRepository transactions;
    @Autowired BudgetRepository budgets;
    @Autowired CategoryRepository categories;
    @Autowired AccountRepository accounts;
    long account, income, expense;
    String date = "2025-01-12";

    @BeforeEach void setup() throws Exception {
        budgets.deleteAll(); transactions.deleteAll(); categories.deleteAll(); accounts.deleteAll();
        account=create("/api/accounts",Map.of("name","Test Checking","type","CHECKING","openingBalance",1000));
        income=create("/api/categories",Map.of("name","Salary","direction","INCOME"));
        expense=create("/api/categories",Map.of("name","Food","direction","EXPENSE"));
    }
    long create(String path, Object body) throws Exception {
        var result=mvc.perform(post(path).contentType(APPLICATION_JSON).content(json.writeValueAsString(body)))
                .andExpect(status().isCreated()).andReturn();
        return json.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }
    Map<String,Object> tx(long category, int amount) {
        return Map.of("accountId",account,"categoryId",category,"amount",amount,"date",date,"description","Test transaction");
    }
    @Test void financialTotalsBalancesAndBudget() throws Exception {
        create("/api/transactions",tx(income,2000));
        create("/api/transactions",tx(expense,500));
        long budget=create("/api/budgets",Map.of("categoryId",expense,"month","2025-01","amount",400));
        mvc.perform(get("/api/analytics/summary").param("from","2025-01-01").param("to","2025-01-31"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.income").value(2000.0))
                .andExpect(jsonPath("$.expenses").value(500.0)).andExpect(jsonPath("$.netCashFlow").value(1500.0))
                .andExpect(jsonPath("$.savingsRatePercent").value(75.0)).andExpect(jsonPath("$.transactionCount").value(2));
        mvc.perform(get("/api/accounts/"+account)).andExpect(status().isOk()).andExpect(jsonPath("$.balance").value(2500.0));
        mvc.perform(get("/api/budgets/"+budget)).andExpect(status().isOk()).andExpect(jsonPath("$.spent").value(500.0))
                .andExpect(jsonPath("$.remaining").value(-100.0)).andExpect(jsonPath("$.utilizationPercent").value(125.0));
        mvc.perform(get("/api/analytics/spending-by-category").param("from","2025-01-01").param("to","2025-01-31"))
                .andExpect(jsonPath("$[0].category").value("Food")).andExpect(jsonPath("$[0].percent").value(100.0));
        mvc.perform(get("/api/analytics/monthly").param("from","2025-01-01").param("to","2025-02-28"))
                .andExpect(jsonPath("$[0].netCashFlow").value(1500.0)).andExpect(jsonPath("$[1].month").value("2025-02"))
                .andExpect(jsonPath("$[1].income").value(0.0));
    }
    @Test void paginationAndTransactionCrud() throws Exception {
        long id=create("/api/transactions",tx(expense,15));
        create("/api/transactions",tx(income,100));
        create("/api/transactions",tx(expense,22));
        mvc.perform(get("/api/transactions").param("direction","EXPENSE").param("size","1"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.totalElements").value(2)).andExpect(jsonPath("$.totalPages").value(2));
        mvc.perform(put("/api/transactions/"+id).contentType(APPLICATION_JSON).content(json.writeValueAsString(tx(expense,30))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.amount").value(30.0));
        mvc.perform(get("/api/transactions/"+id)).andExpect(jsonPath("$.amount").value(30.0));
        mvc.perform(delete("/api/transactions/"+id)).andExpect(status().isNoContent());
        mvc.perform(get("/api/transactions/"+id)).andExpect(status().isNotFound());
    }
    @Test void invalidInputsAndMissingReferences() throws Exception {
        mvc.perform(post("/api/transactions").contentType(APPLICATION_JSON).content(json.writeValueAsString(tx(expense,-5))))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fields.amount").exists());
        mvc.perform(post("/api/transactions").contentType(APPLICATION_JSON).content(json.writeValueAsString(tx(Long.MAX_VALUE,1))))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/budgets").contentType(APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("categoryId",income,"month","2025-01","amount",10))))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/transactions").param("size","0")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/analytics/summary").param("from","2025-02-01").param("to","2025-01-01"))
                .andExpect(status().isBadRequest());
    }
    @Test void protectsReferencedRecordsAndUniqueBudgets() throws Exception {
        create("/api/transactions",tx(expense,20));
        mvc.perform(delete("/api/accounts/"+account)).andExpect(status().isConflict());
        mvc.perform(delete("/api/categories/"+expense)).andExpect(status().isConflict());
        mvc.perform(put("/api/categories/"+expense).contentType(APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("name","Food","direction","INCOME")))).andExpect(status().isConflict());
        var body=Map.of("categoryId",expense,"month","2025-01","amount",100);
        create("/api/budgets",body);
        mvc.perform(post("/api/budgets").contentType(APPLICATION_JSON).content(json.writeValueAsString(body)))
                .andExpect(status().isConflict());
    }
    @Test void emptyPeriodAndHealth() throws Exception {
        mvc.perform(get("/api/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("UP"));
        mvc.perform(get("/api/analytics/summary").param("from","2025-01-01").param("to","2025-01-31"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.transactionCount").value(0)).andExpect(jsonPath("$.savingsRatePercent").value(0.0));
    }
}
