import React, {useEffect, useState} from 'react'
import {Activity, AlertTriangle, CheckCircle2, Clock3, RefreshCw, Target, TrendingUp, Wallet} from 'lucide-react'
import {api} from './api.js'
import {money, monthLabel, dateLabel} from './format.js'
import {Panel, Kpi, Loading, Empty} from './components.jsx'
import './insights.css'

const modelName = {linear_regression: 'Linear regression', trailing_mean: 'Three-month average'}
const riskNames = {
    ALREADY_OVER: 'Already over',
    PROJECTED_OVER: 'Projected over',
    NEAR_LIMIT: 'Near limit',
    WITHIN: 'Within limit',
    INSUFFICIENT_HISTORY: 'Insufficient history'
}
const num = v => v == null ? '—' : money(v)

function timeLabel(value) {
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? 'Unknown' : d.toLocaleString('en-US', {dateStyle: 'medium', timeStyle: 'short'})
}

function Projection({forecast, month}) {
    const actual = Number(month.expenses), pred = forecast.forecast == null ? null : Number(forecast.forecast)
    const max = Math.max(actual, pred ?? 0, 1)
    return <Panel title="Spending outlook" subtitle={monthLabel(month.month) + ' · full-month estimate'}>
        <div className="projection-body">
            <div className="projection-stat"><span>Spent so far</span><strong>{money(actual)}</strong></div>
            <div className="projection-track">
                <div className="projection-fill actual" style={{width: actual / max * 100 + '%'}}/>
            </div>
            <div className="projection-stat"><span>Estimated full-month expenses</span><strong>{num(pred)}</strong>
            </div>
            <div className="projection-track">
                <div className="projection-fill projected"
                     style={{width: pred == null ? '0%' : pred / max * 100 + '%'}}/>
            </div>
            <div className="projection-delta">
                <div>
                    <span>Additional projected spending</span><strong>{pred == null ? '—' : money(Math.max(0, pred - actual))}</strong>
                </div>
                <TrendingUp size={24}/></div>
            <p className="insight-note">{forecast.note}</p>
        </div>
    </Panel>
}

function ModelPerformance({forecast}) {
    const entries = Object.entries(forecast.backtest_mae || {})
    const max = Math.max(...entries.map(([, v]) => Number(v)), 1)
    return <Panel title="Model evaluation" subtitle="Chronological backtesting · lower MAE is better">
        <div className="model-body">
            <div className="model-head"><span className="model-icon"><Activity size={22}/></span>
                <div><span>Selected method</span><strong>{modelName[forecast.model] || 'Not enough history'}</strong>
                </div>
            </div>
            <div className="model-stats">
                <div><span>Completed months</span><strong>{forecast.training_months}</strong></div>
                <div><span>Validation periods</span><strong>{forecast.backtest_months}</strong></div>
            </div>
            {entries.length ? entries.map(([name, value]) => <div key={name} className="model-row">
                <div><span>{modelName[name] || name}{name === forecast.model &&
                    <span className="model-selected">Selected</span>}</span><strong>{money(value)}</strong></div>
                <div className="projection-track">
                    <div className={'projection-fill ' + (name === forecast.model ? 'actual' : 'neutral')}
                         style={{width: Number(value) / max * 100 + '%'}}/>
                </div>
            </div>) : <Empty message="At least six completed months are needed."/>}
            <p className="insight-note">MAE is the mean absolute difference between predicted and actual monthly
                expenses in historical validation periods.</p>
        </div>
    </Panel>
}

function RiskTable({rows}) {
    const severity = {ALREADY_OVER: 0, PROJECTED_OVER: 1, NEAR_LIMIT: 2, WITHIN: 3, INSUFFICIENT_HISTORY: 4}
    const sorted = [...rows].sort((a, b) => (severity[a.risk_status] ?? 9) - (severity[b.risk_status] ?? 9) || a.category.localeCompare(b.category))
    return <Panel title="Budget risk outlook"
                  subtitle="Category predictions based on previous three complete months">{!sorted.length ?
        <Empty message="No current-month budgets available."/> : <div className="table-scroll">
            <table className="insight-table">
                <thead>
                <tr>
                    <th>Category</th>
                    <th className="numeric">Budget limit</th>
                    <th className="numeric">Spent to date</th>
                    <th className="numeric">Projected spend</th>
                    <th className="numeric">Projected remaining</th>
                    <th>Risk</th>
                </tr>
                </thead>
                <tbody>{sorted.map(row => <tr key={row.category_id}>
                    <td className="insight-category">{row.category}</td>
                    <td className="numeric">{money(row.budget_amount)}</td>
                    <td className="numeric">{money(row.spent_to_date)}</td>
                    <td className="numeric amount">{num(row.projected_spending)}</td>
                    <td className={'numeric ' + (row.projected_remaining < 0 ? 'risk-text' : '')}>{num(row.projected_remaining)}</td>
                    <td><span
                        className={'risk-badge ' + row.risk_status.toLowerCase()}>{riskNames[row.risk_status] || row.risk_status}</span>
                    </td>
                </tr>)}</tbody>
            </table>
        </div>}<p className="insight-panel-foot">Projected amounts are estimates, not guarantees. Negative remaining
        means predicted spending exceeds the budget.</p></Panel>
}

function Anomalies({rows}) {
    return <Panel title="Unusual transactions"
                  subtitle="Current-month expenses outside their category’s historical range" action={<span
        className={'risk-badge ' + (rows.length ? 'near_limit' : 'within')}>{rows.length} flagged</span>}>
        {rows.length ? <div className="table-scroll">
            <table className="insight-table">
                <thead>
                <tr>
                    <th>Transaction</th>
                    <th>Category</th>
                    <th>Date</th>
                    <th className="numeric">Amount</th>
                    <th className="numeric">Upper fence</th>
                    <th className="numeric">Historical samples</th>
                </tr>
                </thead>
                <tbody>{rows.map(row => <tr key={row.transaction_id}>
                    <td>
                        <div className="insight-alert-desc"><AlertTriangle size={18}/>
                            <div><strong>{row.description}</strong><small>{row.reason}</small></div>
                        </div>
                    </td>
                    <td>{row.category}</td>
                    <td className="nowrap">{dateLabel(String(row.transaction_date).slice(0, 10))}</td>
                    <td className="numeric amount risk-text">{money(row.amount)}</td>
                    <td className="numeric">{money(row.upper_fence)}</td>
                    <td className="numeric">{row.historical_count}</td>
                </tr>)}</tbody>
            </table>
        </div> : <div className="insight-empty"><CheckCircle2 size={28}/>
            <div><strong>No unusual transactions flagged</strong><p>No current-month expenses crossed the
                category-specific upper fence.</p></div>
        </div>}
        <p className="insight-panel-foot">Detection uses Q3 + 1.5 × IQR and at least 20 prior observations per category.
            A flagged transaction is a statistical outlier, not proof of fraud.</p>
    </Panel>
}

export default function Insights({refresh}) {
    const [snapshot, setSnapshot] = useState(null), [loading, setLoading] = useState(true), [running, setRunning] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('')
    useEffect(() => {
        const controller = new AbortController()
        setLoading(true);
        setError('')
        api.get('/insights', {}, controller.signal).then(x => {
            if (!controller.signal.aborted) setSnapshot(x)
        }).catch(e => {
            if (!controller.signal.aborted) setError(e.message)
        }).finally(() => {
            if (!controller.signal.aborted) setLoading(false)
        })
        return () => controller.abort()
    }, [refresh])
    const generate = async () => {
        if (running) return
        setRunning(true);
        setError('');
        setNotice('')
        try {
            const next = await api.save('/insights/refresh', {});
            setSnapshot(next);
            setNotice('Analytics refreshed successfully.')
        } catch (e) {
            setError(e.message)
        } finally {
            setRunning(false)
        }
    }
    const report = snapshot?.status === 'ready' ? snapshot.report : null
    const risk = report?.budget_risk || [], alerts = report?.anomalies || []
    const over = risk.filter(x => ['ALREADY_OVER', 'PROJECTED_OVER'].includes(x.risk_status)).length
    return <div className="view-stack insights-view">
        <div className="insight-toolbar">
            <div><Clock3 size={17}/>
                <div>
                    <strong>{report ? 'Last generated ' + timeLabel(report.generated_at) : 'Analytics snapshot'}</strong>
                    <p>{report ? 'Data as of ' + dateLabel(report.as_of) + ' · refresh after transaction changes' : 'Generate a report from your existing PostgreSQL records.'}</p>
                </div>
            </div>
            <button onClick={generate} disabled={running || loading} className="button primary"><RefreshCw
                className={running ? 'spinning-icon' : ''} size={17}/>{running ? 'Generating…' : 'Refresh analytics'}
            </button>
        </div>
        {running &&
            <div role="status" className="insight-info"><span className="spinner"/> Running Python analytics. This may
                take a few seconds; you can keep the page open.</div>}
        {notice && !running && <div role="status" className="insight-success"><CheckCircle2 size={17}/>{notice}</div>}
        {error && <div className="error-state" role="alert"><AlertTriangle size={22}/>
            <div><strong>Unable to generate or load insights</strong><p>{error}</p><p>Make sure the updated backend is
                running and the Phase 4 Python environment is installed.</p></div>
        </div>}
        {loading && !report ? <Loading/> : !report ? <Panel title="No report available">
            <div className="insight-empty"><Activity size={28}/>
                <div><strong>Generate your first insights report</strong><p>Select Refresh analytics to calculate
                    forecasts, model evaluation and budget risks without opening another terminal.</p></div>
            </div>
        </Panel> : <>
            <div className="kpi-grid"><Kpi label="Expenses to date" icon={Wallet} tone="teal"
                                           value={money(report.current_month.expenses)}
                                           detail={monthLabel(report.current_month.month)}/><Kpi
                label="Estimated month-end expenses" icon={TrendingUp} tone="blue" value={num(report.forecast.forecast)}
                detail={modelName[report.forecast.model] || 'No forecast yet'}/><Kpi label="Budget alerts" icon={Target}
                                                                                     tone="amber"
                                                                                     value={over + ' / ' + risk.length}
                                                                                     detail="Already or projected over budget"/><Kpi
                label="Unusual transactions" icon={AlertTriangle} tone="violet" value={alerts.length.toLocaleString()}
                detail={report.data_quality.rows_valid.toLocaleString() + ' records analyzed'}/></div>
            <div className="charts-grid"><Projection forecast={report.forecast}
                                                     month={report.current_month}/><ModelPerformance
                forecast={report.forecast}/></div>
            <RiskTable rows={risk}/><Anomalies rows={alerts}/>
            <div className="insight-disclaimer"><Activity size={16}/><span>Predictive analytics uses statistical models and local data; estimates are not guarantees. The supplied demo data is fictional. No external AI or banking API is used.</span>
            </div>
        </>}
    </div>
}
