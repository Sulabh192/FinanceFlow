import unittest
from datetime import date
import numpy as np
import pandas as pd
from financeflow_analytics import clean_transactions, completed_months, forecast_month, detect_anomalies, budget_risk

TODAY=date(2026,12,20)

def monthly(values):
    months=pd.date_range(end="2026-12-01",periods=len(values),freq="MS")
    return pd.DataFrame({"month":months,"expenses":values})

class AnalyticsTests(unittest.TestCase):
    def test_quality(self):
        rows=pd.DataFrame({"transaction_id":[1,1,2,3],"transaction_date":["2026-12-01"]*4,
            "amount":[10,10,-2,5],"direction":["EXPENSE","EXPENSE","EXPENSE","invalid"],
            "account_id":[1]*4,"category_id":[1]*4})
        clean,report=clean_transactions(rows)
        self.assertEqual(len(clean),1)
        self.assertEqual(report["duplicate_ids"],1)
        self.assertEqual(report["invalid_rows"],2)

    def test_forecast_excludes_first_and_current(self):
        m=monthly([99999,100,200,300,400,500,600,700,800,5])
        history=completed_months(m,TODAY)
        self.assertEqual(list(history["expenses"]),[100,200,300,400,500,600,700,800])
        f=forecast_month(m,TODAY)
        self.assertEqual(f["model"],"linear_regression")
        self.assertAlmostEqual(f["forecast"],900,places=2)
        self.assertAlmostEqual(f["backtest_mae"]["linear_regression"],0.0,places=2)

    def test_insufficient_history(self):
        self.assertIsNone(forecast_month(monthly([10,20,30]),TODAY)["forecast"])

    def test_forecast_cannot_be_less_than_actual(self):
        f=forecast_month(monthly([50]*9+[500]),TODAY)
        self.assertEqual(f["forecast"],500)
        self.assertLess(f["raw_forecast"],500)

    def test_anomalies_use_prior_months_and_category(self):
        rows=[]
        for i in range(24):
            rows.append({"transaction_id":i,"transaction_date":pd.Timestamp("2026-11-15"),"category_id":1,
                         "category":"Dining","description":"usual","amount":10+(i%4),"direction":"EXPENSE"})
        rows += [{"transaction_id":100,"transaction_date":pd.Timestamp("2026-12-05"),"category_id":1,
                  "category":"Dining","description":"unusual","amount":100,"direction":"EXPENSE"},
                 {"transaction_id":101,"transaction_date":pd.Timestamp("2026-12-05"),"category_id":2,
                  "category":"Housing","description":"no history","amount":1000,"direction":"EXPENSE"}]
        anomalies=detect_anomalies(pd.DataFrame(rows),TODAY)
        self.assertEqual(list(anomalies["transaction_id"]),[100])

    def test_budget_risk(self):
        total=monthly([100]*6)
        b=pd.DataFrame({"month":[pd.Timestamp("2026-12-01")],"category_id":[1],"category":["Dining"],
                       "budget_amount":[100],"spent":[40]})
        trends=pd.DataFrame({"month":pd.date_range("2026-09-01",periods=3,freq="MS"),"category_id":[1]*3,"spent":[120,150,130]})
        result=budget_risk(b,trends,total,TODAY)
        self.assertEqual(result.iloc[0]["risk_status"],"PROJECTED_OVER")
        self.assertAlmostEqual(result.iloc[0]["projected_spending"],133.33,places=2)

if __name__=="__main__":
    unittest.main()
