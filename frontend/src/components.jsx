import React, {useEffect, useRef, useState} from 'react'
import {
    AlertCircle,
    ArrowDownLeft,
    ArrowUpRight,
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    Edit3,
    Plus,
    RefreshCw,
    Trash2,
    X,
    Wallet,
    Check,
    Inbox
} from 'lucide-react'
import {
    money,
    wholeMoney,
    percent,
    monthLabel,
    currentMonth,
    shiftMonth,
    categorySegments,
    dateLabel,
    localDate
} from './format.js'

export function useRemote(load, deps) {
    const [state, setState] = useState({loading: true, data: null, error: null})
    useEffect(() => {
        const controller = new AbortController()
        setState(prev => ({loading: true, data: prev.data, error: null}))
        load(controller.signal).then(data => {
            if (!controller.signal.aborted) setState({loading: false, data, error: null})
        }).catch(error => {
            if (!controller.signal.aborted) setState({
                loading: false,
                data: null,
                error: error.message || 'Unable to reach the backend'
            })
        })
        return () => controller.abort()
    }, deps)
    return state
}

export function Panel({title, subtitle, action, children, className = ''}) {
    return <section className={'panel ' + className}>
        <header className="panel-header">
            <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
            {action}</header>
        {children}</section>
}

export function Loading() {
    return <div className="placeholder" role="status"><span className="spinner"/> Loading data…</div>
}

export function ErrorState({error, retry}) {
    return <div className="error-state" role="alert"><AlertCircle size={22}/>
        <div><strong>Unable to load data</strong><p>{error}</p><p>Check that FinanceFlow's Spring Boot backend is
            running.</p></div>
        {retry && <button className="button secondary" onClick={retry}><RefreshCw size={15}/> Retry</button>}</div>
}

export function Empty({message = 'No records for this selection.'}) {
    return <div className="placeholder"><Inbox size={26}/><span>{message}</span></div>
}

export function MonthPicker({value, onChange, allowFuture = false}) {
    return <div className="month-picker">
        <button className="icon-button" aria-label="Previous month" onClick={() => onChange(shiftMonth(value, -1))}>
            <ChevronLeft size={16}/></button>
        <label><CalendarDays size={15}/><span>{monthLabel(value)}</span><input type="month" aria-label="Select month"
                                                                               value={value}
                                                                               max={allowFuture ? undefined : currentMonth()}
                                                                               onChange={e => {
                                                                                   if (e.target.value) onChange(e.target.value)
                                                                               }}/></label>
        <button className="icon-button" aria-label="Next month" disabled={!allowFuture && value >= currentMonth()}
                onClick={() => onChange(shiftMonth(value, 1))}><ChevronRight size={16}/></button>
    </div>
}

export function Kpi({label, value, icon: Icon, tone = 'teal', detail}) {
    return <article className="kpi">
        <div className="kpi-top"><span>{label}</span>
            <div className={'kpi-icon ' + tone}><Icon size={19}/></div>
        </div>
        <strong className="kpi-number">{value}</strong><p>{detail}</p></article>
}

export function CashFlowChart({rows}) {
    const max = Math.max(1, ...rows.flatMap(r => [Number(r.income), Number(r.expenses)]))
    const step = Math.max(1, Math.ceil((max / 4) / Math.pow(10, Math.floor(Math.log10(max / 4)))) * Math.pow(10, Math.floor(Math.log10(max / 4))))
    const top = step * 4
    return <div className="cash-chart" role="img"
                aria-label={'Income and expenses by month: ' + rows.map(r => monthLabel(r.month) + ', income ' + money(r.income) + ', expenses ' + money(r.expenses)).join('; ')}>
        <div className="chart-legend"><span><i className="dot income"/>Income</span><span><i className="dot expenses"/>Expenses</span>
        </div>
        <div className="chart-body">
            <div className="y-axis">{[4, 3, 2, 1, 0].map(x => <span
                key={x}>{x === 0 ? '$0' : wholeMoney(x * step)}</span>)}</div>
            <div className="plot">{[0, 1, 2, 3, 4].map(x => <div key={x} className="gridline"
                                                                 style={{top: x * 25 + '%'}}/>)}
                <div className="bars">{rows.map(row => <div key={row.month} className="bar-group">
                    <div className="bar-pair">
                        <div className="bar income" style={{height: Math.max(0, Number(row.income) / top * 100) + '%'}}
                             title={monthLabel(row.month) + ' income ' + money(row.income)}/>
                        <div className="bar expenses"
                             style={{height: Math.max(0, Number(row.expenses) / top * 100) + '%'}}
                             title={monthLabel(row.month) + ' expenses ' + money(row.expenses)}/>
                    </div>
                    <span className="x-label">{monthLabel(row.month, true)}</span></div>)}</div>
            </div>
        </div>
    </div>
}

export function SpendingChart({rows}) {
    if (!rows.length) return <Empty message="No expenses in this month."/>
    const segments = categorySegments(rows)
    const gradient = segments.map(x => x.color + ' ' + x.start + '% ' + x.end + '%').join(', ')
    const total = rows.reduce((s, x) => s + Number(x.amount), 0)
    return <div className="spending-chart">
        <div className="donut" style={{background: 'conic-gradient(' + gradient + ')'}} role="img"
             aria-label={'Total expenses ' + money(total)}>
            <div className="donut-center"><span>Total expenses</span><strong>{money(total)}</strong></div>
        </div>
        <div className="spending-legend">{segments.map(x => <div className="legend-row" key={x.categoryId}><span
            className="legend-name"><i style={{background: x.color}}
                                       className="dot"/>{x.category}</span><strong>{money(x.amount)}</strong><span
            className="legend-percent">{percent(x.percent)}</span></div>)}</div>
    </div>
}

export function BudgetMeter({budget, compact = false, onEdit, onDelete}) {
    const ratio = Number(budget.utilizationPercent)
    return <div className={'budget-meter ' + (compact ? 'compact' : '')}>
        <div className="budget-top"><span className="budget-title">{budget.categoryName}</span><span
            className={'budget-status ' + (ratio > 100 ? 'over' : ratio >= 80 ? 'near' : 'under')}>{ratio > 100 ? 'Over budget' : ratio >= 80 ? 'Near limit' : 'Within budget'}</span>{!compact &&
            <div className="row-actions">
                <button className="icon-button" title="Edit budget"
                        aria-label={'Edit ' + budget.categoryName + ' budget'} onClick={() => onEdit(budget)}><Edit3
                    size={15}/></button>
                <button className="icon-button danger-icon" title="Delete budget"
                        aria-label={'Delete ' + budget.categoryName + ' budget'} onClick={() => onDelete(budget)}>
                    <Trash2 size={15}/></button>
            </div>}</div>
        <div className="budget-amounts">
            <strong>{money(budget.spent)}</strong><span>of {money(budget.amount)}</span><span
            className="budget-pct">{percent(ratio)}</span></div>
        <div className="progress-track">
            <div className={'progress-fill ' + (ratio > 100 ? 'over' : ratio >= 80 ? 'near' : 'under')}
                 style={{width: Math.max(0, Math.min(100, ratio)) + '%'}}/>
        </div>
        {!compact &&
            <p className="budget-remaining">{money(Math.abs(Number(budget.remaining)))} {Number(budget.remaining) < 0 ? 'over budget' : 'remaining'}</p>}
    </div>
}

export function TransactionTable({items, onEdit, onDelete, compact = false}) {
    if (!items?.length) return <Empty message="No matching transactions."/>
    return <div className={'table-scroll ' + (compact ? 'compact-table' : '')}>
        <table>
            <thead>
            <tr>
                <th>Description</th>
                <th>Category</th>
                <th>Date</th>
                {!compact && <th>Account</th>}
                <th className="numeric">Amount</th>
                {!compact && <th className="numeric">Actions</th>}</tr>
            </thead>
            <tbody>{items.map(t => <tr key={t.id}>
                <td>
                    <div className="transaction-description"><span
                        className={'txn-icon ' + (t.direction === 'INCOME' ? 'credit' : 'debit')}>{t.direction === 'INCOME' ?
                        <ArrowDownLeft size={17}/> : <ArrowUpRight size={17}/>}</span><span>{t.description}{compact &&
                        <small className="compact-meta">{t.categoryName} · {dateLabel(t.date)}</small>}</span></div>
                </td>
                <td><span className="category-tag">{t.categoryName}</span></td>
                <td className="muted nowrap">{dateLabel(t.date)}</td>
                {!compact && <td className="muted">{t.accountName}</td>}
                <td className={'numeric amount ' + (t.direction === 'INCOME' ? 'positive' : '')}>{t.direction === 'INCOME' ? '+' : '−'}{money(t.amount)}</td>
                {!compact && <td>
                    <div className="row-actions">
                        <button className="icon-button" title="Edit transaction" aria-label={'Edit ' + t.description}
                                onClick={() => onEdit(t)}><Edit3 size={15}/></button>
                        <button className="icon-button danger-icon" title="Delete transaction"
                                aria-label={'Delete ' + t.description} onClick={() => onDelete(t)}><Trash2 size={15}/>
                        </button>
                    </div>
                </td>}</tr>)}</tbody>
        </table>
    </div>
}

export function Modal({title, description, children, onClose, busy = false}) {
    const ref = useRef(null)
    useEffect(() => {
        const el = ref.current;
        el.showModal();
        return () => el.close()
    }, [])
    return <dialog ref={ref} className="modal" onCancel={e => {
        e.preventDefault();
        if (!busy) onClose()
    }}>
        <header>
            <div><h2>{title}</h2>{description && <p>{description}</p>}</div>
            <button type="button" className="icon-button" aria-label="Close dialog" disabled={busy} onClick={onClose}><X
                size={21}/></button>
        </header>
        {children}</dialog>
}

export function TransactionForm({record, accounts, categories, onSave, onClose}) {
    const [form, setForm] = useState({
        description: record?.description || '',
        date: record?.date || localDate(),
        amount: record?.amount ?? '',
        accountId: record?.accountId ?? accounts[0]?.id ?? '',
        direction: record?.direction || 'EXPENSE',
        categoryId: record?.categoryId ?? categories.find(c => c.direction === 'EXPENSE')?.id ?? ''
    })
    const [busy, setBusy] = useState(false), [error, setError] = useState('')
    const update = (key, value) => setForm(f => ({...f, [key]: value}))
    const submit = async e => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
            await onSave({
                description: form.description.trim(),
                date: form.date,
                amount: Number(form.amount),
                accountId: Number(form.accountId),
                categoryId: Number(form.categoryId)
            }, record?.id)
        } catch (e) {
            setError(e.message);
            setBusy(false)
        }
    }
    return <Modal title={record ? 'Edit transaction' : 'New transaction'} description="Amounts are stored in USD."
                  onClose={onClose} busy={busy}>
        <form onSubmit={submit}>
            <div className="form-grid"><label className="full">Description<input required maxLength={150}
                                                                                 value={form.description}
                                                                                 onChange={e => update('description', e.target.value)}
                                                                                 placeholder="e.g. Grocery purchase"/></label><label>Type<select
                value={form.direction} onChange={e => {
                const direction = e.target.value;
                setForm(f => ({...f, direction, categoryId: categories.find(c => c.direction === direction)?.id ?? ''}))
            }}>
                <option value="EXPENSE">Expense</option>
                <option value="INCOME">Income</option>
            </select></label><label>Amount ($)<input required type="number" min="0.01" max="9999999999999.99"
                                                     step="0.01" value={form.amount}
                                                     onChange={e => update('amount', e.target.value)}/></label><label>Category<select
                required value={form.categoryId} onChange={e => update('categoryId', e.target.value)}>
                <option value="">Select category</option>
                {categories.filter(c => c.direction === form.direction).map(c => <option key={c.id}
                                                                                         value={c.id}>{c.name}</option>)}
            </select></label><label>Account<select required value={form.accountId}
                                                   onChange={e => update('accountId', e.target.value)}>
                <option value="">Select account</option>
                {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label
                className="full">Date<input required type="date" max={localDate()} value={form.date}
                                            onChange={e => update('date', e.target.value)}/></label></div>
            {error && <p role="alert" className="form-error">{error}</p>}
            <footer>
                <button type="button" className="button secondary" onClick={onClose} disabled={busy}>Cancel</button>
                <button className="button primary"
                        disabled={busy}>{busy ? 'Saving…' : record ? 'Save changes' : 'Add transaction'}</button>
            </footer>
        </form>
    </Modal>
}

export function BudgetForm({record, month, categories, onSave, onClose}) {
    const expenses = categories.filter(c => c.direction === 'EXPENSE')
    const [form, setForm] = useState({
        categoryId: record?.categoryId ?? expenses[0]?.id ?? '',
        month: record?.month ?? month,
        amount: record?.amount ?? ''
    })
    const [busy, setBusy] = useState(false), [error, setError] = useState('')
    const update = (k, v) => setForm(f => ({...f, [k]: v}))
    const submit = async e => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
            await onSave({...form, categoryId: Number(form.categoryId), amount: Number(form.amount)}, record?.id)
        } catch (e) {
            setError(e.message);
            setBusy(false)
        }
    }
    return <Modal title={record ? 'Edit budget' : 'New monthly budget'}
                  description="Set a monthly spending limit for an expense category." onClose={onClose} busy={busy}>
        <form onSubmit={submit}>
            <div className="form-grid"><label className="full">Category<select value={form.categoryId} required
                                                                               onChange={e => update('categoryId', e.target.value)}>
                <option value="">Select category</option>
                {expenses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label><label>Month<input required type="month" value={form.month}
                                                onChange={e => update('month', e.target.value)}/></label><label>Spending
                limit ($)<input required type="number" min="0.01" max="9999999999999.99" step="0.01" value={form.amount}
                                onChange={e => update('amount', e.target.value)}/></label></div>
            {error && <p role="alert" className="form-error">{error}</p>}
            <footer>
                <button className="button secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button>
                <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save budget'}</button>
            </footer>
        </form>
    </Modal>
}

export function DeleteModal({title, description, onClose, onConfirm}) {
    const [busy, setBusy] = useState(false), [error, setError] = useState('')
    const confirm = async () => {
        setBusy(true);
        try {
            await onConfirm()
        } catch (e) {
            setError(e.message);
            setBusy(false)
        }
    }
    return <Modal title={title} description={description} onClose={onClose} busy={busy}>{error &&
        <p role="alert" className="form-error">{error}</p>}
        <footer>
            <button className="button secondary" disabled={busy} onClick={onClose}>Cancel</button>
            <button className="button danger-button" onClick={confirm}
                    disabled={busy}>{busy ? 'Deleting…' : 'Delete'}</button>
        </footer>
    </Modal>
}
