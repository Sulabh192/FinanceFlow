"""FinanceFlow Phase 4: SQL extraction, data checks, forecasting, anomalies, reporting."""
from __future__ import annotations
import argparse
from datetime import date, datetime, timezone
import json
import math
from pathlib import Path
import sys
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import StrMethodFormatter

ROOT=Path(__file__).resolve().parent
DEFAULT_OUTPUT=ROOT.parent/"reports"/"analytics"

def clean_transactions(frame: pd.DataFrame) -> tuple[pd.DataFrame,dict]:
    """Normalize types and quarantine invalid rows; do not silently discard valid transactions."""
    t=frame.copy()
    t["transaction_date"]=pd.to_datetime(t["transaction_date"],errors="coerce")
    t["amount"]=pd.to_numeric(t["amount"],errors="coerce")
    invalid=(t["transaction_date"].isna() | t["amount"].isna() |
             ~np.isfinite(t["amount"]) | (t["amount"]<=0) |
             ~t["direction"].isin(["INCOME","EXPENSE"]) |
             t[["transaction_id","category_id","account_id"]].isna().any(axis=1))
    duplicates=t.duplicated("transaction_id",keep="first") & ~invalid
    report={"rows_read":len(t),"invalid_rows":int(invalid.sum()),"duplicate_ids":int(duplicates.sum()),
            "rows_valid":int((~invalid & ~duplicates).sum())}
    return t.loc[~invalid & ~duplicates].copy(),report

def completed_months(monthly: pd.DataFrame, today: date) -> pd.DataFrame:
    """First month may have incomplete coverage; current month is partial and excluded."""
    m=monthly.copy()
    m["month"]=pd.to_datetime(m["month"])
    m=m.sort_values("month")
    if len(m)<2:
        return m.iloc[0:0]
    current=pd.Timestamp(today).to_period("M").start_time
    return m.loc[(m["month"]>m["month"].min()) & (m["month"]<current)].copy()

def predict(values, method):
    arr=np.array(values,dtype=float)[-12:]
    if method=="trailing_mean":
        return max(0.0,float(arr[-3:].mean()))
    slope,intercept=np.polyfit(np.arange(len(arr),dtype=float),arr,1)
    return max(0.0,float(intercept+slope*len(arr)))

def forecast_month(monthly: pd.DataFrame, today: date) -> dict:
    """Compare OLS trend against 3-month average using chronological backtesting."""
    history=completed_months(monthly,today)
    vals=pd.to_numeric(history["expenses"],errors="raise").to_numpy(dtype=float)
    current=pd.Timestamp(today).to_period("M").start_time
    m=monthly.copy()
    m["month"]=pd.to_datetime(m["month"])
    actual=float(m.loc[m["month"]==current,"expenses"].sum())
    result={"month":current.strftime("%Y-%m"),"actual_spending":round(actual,2),
            "training_months":len(vals),"model":None,"forecast":None,"raw_forecast":None,
            "backtest_mae":{},"backtest_months":0,"note":"Insufficient completed-month history (need at least 6 months)."}
    if len(vals)<6:
        return result
    methods=["trailing_mean","linear_regression"]
    starts=range(max(4,len(vals)-6),len(vals))
    errors={method:float(np.mean([abs(predict(vals[:i],method)-vals[i]) for i in starts])) for method in methods}
    winner=min(methods,key=lambda method:errors[method])
    estimate=predict(vals,winner)
    result.update(model=winner,raw_forecast=round(estimate,2),forecast=round(max(actual,estimate),2),
                  backtest_mae={k:round(v,2) for k,v in errors.items()},backtest_months=len(starts),
                  note="Historical estimate for the full current month; capped at a minimum of current actual spending. Not a guarantee.")
    return result

ANOMALY_COLUMNS=["transaction_id","transaction_date","category","description","amount","upper_fence","historical_count","reason"]
def detect_anomalies(transactions: pd.DataFrame, today: date) -> pd.DataFrame:
    """Category-specific upper Tukey fence from the preceding six calendar months."""
    current=pd.Timestamp(today).to_period("M").start_time
    start=current-pd.DateOffset(months=6)
    exp=transactions.loc[transactions["direction"]=="EXPENSE"]
    hist=exp.loc[(exp["transaction_date"]>=start)&(exp["transaction_date"]<current)]
    recent=exp.loc[(exp["transaction_date"]>=current)&(exp["transaction_date"]<=pd.Timestamp(today))]
    out=[]
    for cat_id,group in hist.groupby("category_id"):
        if len(group)<20: continue
        q1,q3=group["amount"].quantile([.25,.75]).tolist()
        fence=float(q3+1.5*(q3-q1))
        for _,row in recent.loc[(recent["category_id"]==cat_id)&(recent["amount"]>fence)].iterrows():
            out.append({"transaction_id":int(row["transaction_id"]),"transaction_date":row["transaction_date"].date(),
                        "category":row["category"],"description":row["description"],"amount":round(float(row["amount"]),2),
                        "upper_fence":round(fence,2),"historical_count":len(group),"reason":"Above category Q3 + 1.5 × IQR"})
    return pd.DataFrame(out,columns=ANOMALY_COLUMNS).sort_values("amount",ascending=False).reset_index(drop=True)

BUDGET_COLUMNS=["category_id","category","budget_amount","spent_to_date","projected_spending","projected_remaining","risk_status","history_months"]
def budget_risk(budgets: pd.DataFrame, trends: pd.DataFrame, monthly: pd.DataFrame, today: date) -> pd.DataFrame:
    """Baseline: mean category spend over last 3 fully observed calendar months."""
    current=pd.Timestamp(today).to_period("M").start_time
    full=completed_months(monthly,today)
    prior=full["month"].tail(3)
    trend=trends.copy();trend["month"]=pd.to_datetime(trend["month"])
    b=budgets.copy();b["month"]=pd.to_datetime(b["month"])
    rows=[]
    for _,r in b.loc[b["month"]==current].iterrows():
        h=trend.loc[(trend["category_id"]==r["category_id"]) & trend["month"].isin(prior)]
        target=float(r["budget_amount"]);actual=float(r["spent"])
        months=len(h); project=max(actual,float(pd.to_numeric(h["spent"]).mean())) if months==3 else None
        status=("ALREADY_OVER" if actual>target else "INSUFFICIENT_HISTORY" if project is None else
                "PROJECTED_OVER" if project>target else "NEAR_LIMIT" if project>=target*.8 else "WITHIN")
        rows.append({"category_id":int(r["category_id"]),"category":r["category"],"budget_amount":round(target,2),
                     "spent_to_date":round(actual,2),"projected_spending":round(project,2) if project is not None else None,
                     "projected_remaining":round(target-project,2) if project is not None else None,"risk_status":status,"history_months":months})
    return pd.DataFrame(rows,columns=BUDGET_COLUMNS)

def render_charts(monthly, risks, forecast, today, out):
    plt.rcParams.update({"font.size":11,"axes.spines.top":False,"axes.spines.right":False,
                         "axes.labelcolor":"#29413e","text.color":"#223c38","axes.edgecolor":"#dbe5e1",
                         "figure.facecolor":"white","axes.facecolor":"white"})
    current=pd.Timestamp(today).to_period("M").start_time
    m=monthly.copy();m["month"]=pd.to_datetime(m["month"]);m=m.sort_values("month").tail(12)
    x=np.arange(len(m));income=pd.to_numeric(m["income"]).to_numpy(dtype=float);expense=pd.to_numeric(m["expenses"]).to_numpy(dtype=float)
    fig,ax=plt.subplots(figsize=(11,5.4),layout="constrained")
    ax.bar(x-.18,income,width=.36,color="#168777",label="Income")
    ax.bar(x+.18,expense,width=.36,color="#a5d3c5",label="Expenses")
    if forecast["forecast"] is not None and len(m) and m["month"].iloc[-1]==current:
        ax.scatter(x[-1]+.18,forecast["forecast"],marker="D",s=70,color="#ce852b",zorder=5,label="Current month full-period forecast")
    ax.set_xticks(x,[d.strftime("%b %y")+("*" if d==current else "") for d in m["month"]])
    ax.yaxis.set_major_formatter(StrMethodFormatter("${x:,.0f}"));ax.grid(axis="y",alpha=.2);ax.set_axisbelow(True)
    ax.set_title("Monthly income and expenses",loc="left",fontweight="bold",fontsize=17,pad=42)
    ax.set_xlabel("* Current month to date; forecast uses completed months only");ax.legend(frameon=False,loc="lower left",bbox_to_anchor=(0,1.01),ncols=3,fontsize=9)
    fig.savefig(out/"monthly_cash_flow.png",dpi=145);plt.close(fig)

    if not risks.empty:
        r=risks.sort_values("budget_amount",ascending=True);y=np.arange(len(r))
        fig,ax=plt.subplots(figsize=(10,max(4.8,len(r)*.48+2)),layout="constrained")
        ax.barh(y,r["budget_amount"],height=.65,color="#e3ebe7",label="Budget limit")
        ax.barh(y,r["spent_to_date"],height=.40,color="#168777",label="Spent to date")
        projected=pd.to_numeric(r["projected_spending"],errors="coerce")
        ax.scatter(projected,y,color="#cd852d",marker="D",s=55,label="Projected full-month spend",zorder=5)
        ax.set_yticks(y,r["category"]);ax.xaxis.set_major_formatter(StrMethodFormatter("${x:,.0f}"))
        ax.grid(axis="x",alpha=.2);ax.set_axisbelow(True);ax.set_title("Monthly budget outlook",loc="left",fontweight="bold",fontsize=17,pad=42)
        ax.legend(frameon=False,loc="lower left",bbox_to_anchor=(0,1.01),ncols=3,fontsize=9);fig.savefig(out/"budget_outlook.png",dpi=145);plt.close(fig)

def json_ready(obj):
    if isinstance(obj,dict): return {k:json_ready(v) for k,v in obj.items()}
    if isinstance(obj,list): return [json_ready(v) for v in obj]
    if isinstance(obj,(date,datetime,pd.Timestamp)): return obj.isoformat()
    if isinstance(obj,np.generic): return json_ready(obj.item())
    if obj is None or (isinstance(obj,float) and not math.isfinite(obj)): return None
    return obj

def run(today,tables,out):
    out=Path(out);out.mkdir(parents=True,exist_ok=True)
    (out/".gitignore").write_text("*\n!.gitignore\n",encoding="utf-8")
    clean,quality=clean_transactions(tables["transactions"])
    # Stop instead of mixing different row populations when database data is malformed.
    if quality["invalid_rows"] or quality["duplicate_ids"]:
        raise ValueError(f"Data quality checks failed: {quality}. Fix source data before generating the report.")
    monthly=tables["monthly_cash_flow"]
    # Cross-check SQL aggregates against the independently cleaned input.
    sql_expenses=float(pd.to_numeric(monthly["expenses"]).sum())
    sql_income=float(pd.to_numeric(monthly["income"]).sum())
    pandas_expenses=float(clean.loc[clean["direction"]=="EXPENSE","amount"].sum())
    pandas_income=float(clean.loc[clean["direction"]=="INCOME","amount"].sum())
    if not (math.isclose(sql_expenses,pandas_expenses,abs_tol=.005) and math.isclose(sql_income,pandas_income,abs_tol=.005)):
        raise ValueError("SQL/Pandas reconciliation failed; no report generated.")
    forecast=forecast_month(monthly,today);anomalies=detect_anomalies(clean,today)
    risks=budget_risk(tables["budget_performance"],tables["category_trends"],monthly,today)
    current=pd.Timestamp(today).to_period("M").start_time
    cur=monthly.loc[pd.to_datetime(monthly["month"])==current]
    income=float(pd.to_numeric(cur["income"]).sum());expenses=float(pd.to_numeric(cur["expenses"]).sum())
    summary={"as_of":today.isoformat(),"generated_at":datetime.now(timezone.utc).isoformat(),
             "dataset_note":"Synthetic demo records by default; includes locally entered transactions if any.",
             "data_quality":quality,"current_month":{"month":current.strftime("%Y-%m"),"income":round(income,2),"expenses":round(expenses,2),
             "net_cash_flow":round(income-expenses,2),"savings_rate_percent":round(100*(income-expenses)/income,2) if income else None},
             "forecast":forecast,"anomaly_count":len(anomalies),
             "budget_risk":risks.to_dict("records"),"anomalies":anomalies.to_dict("records")}
    for name,table in tables.items():
        # Transactions retain exact decimal values from PostgreSQL for exported data.
        table.to_csv(out/f"{name}.csv",index=False)
    anomalies.to_csv(out/"unusual_transactions.csv",index=False)
    risks.to_csv(out/"budget_risk.csv",index=False)
    render_charts(monthly,risks,forecast,today,out)
    if risks.empty: (out/"budget_outlook.png").unlink(missing_ok=True)
    prediction=f"${forecast['forecast']:,.2f} ({forecast['model'].replace('_',' ')})" if forecast["forecast"] is not None else "Insufficient history"
    over=int(risks["risk_status"].isin(["ALREADY_OVER","PROJECTED_OVER"]).sum())
    lines=["# FinanceFlow analytics report",f"As of {today.isoformat()} · amounts in USD",
           "",f"- Records analyzed: {quality['rows_valid']:,}",f"- Month-to-date income: ${income:,.2f}",f"- Month-to-date expenses: ${expenses:,.2f}",
           f"- Net cash flow: ${income-expenses:,.2f}",f"- Full-month expense forecast: {prediction}",
           f"- Unusual transactions flagged: {len(anomalies)}",f"- Categories already/projected over budget: {over}",
           "", "## Model validation",f"- Completed training months: {forecast['training_months']}",f"- Backtest periods: {forecast['backtest_months']}"]
    lines.extend(f"- {name.replace('_',' ')} MAE: ${value:,.2f}" for name,value in forecast["backtest_mae"].items())
    lines.extend(["", "## Interpretation",forecast["note"],"Anomalies are category-specific statistical outliers, not confirmed fraud.",
                  "Budget predictions use the mean of the previous three complete months; estimates are not guarantees.",
                  "The current month is partial. Synthetic records are for demonstration, not real financial advice.", "",
                  "See CSV tables, insights.json and PNG charts for supporting evidence."])
    (out/"summary.md").write_text("\n".join(lines)+"\n",encoding="utf-8")
    # Publish only a complete report; readers never see a partially written JSON file.
    import tempfile
    with tempfile.NamedTemporaryFile(mode="w",encoding="utf-8",dir=out,prefix=".insights-",suffix=".tmp",delete=False) as fh:
        temporary=Path(fh.name)
        try:
            json.dump(json_ready(summary),fh,indent=2,allow_nan=False)
        except Exception:
            fh.close()
            temporary.unlink(missing_ok=True)
            raise
    try:
        temporary.replace(out/"insights.json")
    finally:
        temporary.unlink(missing_ok=True)
    return summary

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path,default=DEFAULT_OUTPUT,help="Report directory (local-only by default)")
    args=parser.parse_args()
    try:
        from db import load_snapshot
        today,tables=load_snapshot()
        report=run(today,tables,args.output)
        print(f"Analytics complete: {report['data_quality']['rows_valid']:,} transactions analyzed.")
        print(f"Current-month expenses: ${report['current_month']['expenses']:,.2f}")
        estimate=report["forecast"]["forecast"]
        print(f"Forecast: ${estimate:,.2f}" if estimate is not None else "Forecast: insufficient history")
        print(f"Unusual transactions: {report['anomaly_count']}")
        print("Reports:",args.output.resolve())
    except Exception as exc:
        # Connection failures do not echo credentials. A concise diagnostic is enough.
        print(f"Analytics failed: {exc}",file=sys.stderr)
        print("Check PostgreSQL is running, database financeflow exists, and the password is correct.",file=sys.stderr)
        return 1
    return 0

if __name__=="__main__":
    raise SystemExit(main())
