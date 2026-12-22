import React, {useState, useEffect} from 'react'
import {
    Activity,
    ArrowDownLeft,
    ArrowUpRight,
    ArrowRight,
    ChartNoAxesCombined,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    CircleDollarSign,
    ClipboardList,
    CreditCard,
    LayoutDashboard,
    Menu,
    Plus,
    RefreshCw,
    Search,
    Target,
    Wallet,
    X
} from 'lucide-react'
import {api, transactionsPage} from './api.js'
import Insights from './Insights.jsx'
import CsvImport from './CsvImport.jsx'
import {FileUp} from 'lucide-react'
import {money, percent, currentMonth, monthBounds, shiftMonth, monthLabel, localDate} from './format.js'
import {
    useRemote,
    Panel,
    Loading,
    ErrorState,
    Empty,
    MonthPicker,
    Kpi,
    CashFlowChart,
    SpendingChart,
    BudgetMeter,
    TransactionTable,
    TransactionForm,
    BudgetForm,
    DeleteModal
} from './components.jsx'

const views = [
    {id: 'overview', label: 'Overview', icon: LayoutDashboard},
    {id: 'transactions', label: 'Transactions', icon: ClipboardList},
    {id: 'budgets', label: 'Budgets', icon: Target},
    {id: 'accounts', label: 'Accounts', icon: Wallet},
    {id: 'insights', label: 'Insights', icon: Activity},
    {id: 'import', label: 'Import data', icon: FileUp}
]

function Brand() {
    return <div className="brand">
        <div className="brand-mark"><ChartNoAxesCombined size={24} strokeWidth={2.5}/></div>
        <div><span>Finance<span className="brand-flow">Flow</span></span><small>Personal finance analytics</small></div>
    </div>
}

function Sidebar({view, navigate, connected, mobileOpen, onClose}) {
    return <>
        <button aria-label="Close navigation" className={'mobile-scrim ' + (mobileOpen ? 'show' : '')}
                onClick={onClose}/>
        <aside className={'sidebar ' + (mobileOpen ? 'open' : '')}><Brand/>
            <nav aria-label="Main navigation">
                <div className="nav-caption">Workspace</div>
                {views.map(({id, label, icon: Icon}) => <button key={id}
                                                                className={'nav-link ' + (view === id ? 'active' : '')}
                                                                aria-current={view === id ? 'page' : undefined}
                                                                onClick={() => {
                                                                    navigate(id);
                                                                    onClose()
                                                                }}><Icon size={19}/><span>{label}</span>{view === id &&
                    <span className="nav-indicator"/>}</button>)}</nav>
            <div className="sidebar-bottom">
                <div className="environment">
                    <div className={'status-dot ' + (connected ? 'connected' : '')}/>
                    <div><strong>{connected ? 'Database connected' : 'Connection pending'}</strong><small>Local
                        workspace · USD</small></div>
                </div>
                <div className="workspace-note"><span className="workspace-symbol">FF</span>
                    <div><strong>Demo workspace</strong><small>Fictional financial data</small></div>
                </div>
            </div>
        </aside>
    </>
}

function Overview({month, refresh, navigate, retry}) {
    const remote = useRemote(async signal => {
        const range = monthBounds(month)
        const [summary, monthly, spending, budgets, recent] = await Promise.all([
            api.get('/analytics/summary', range, signal),
            api.get('/analytics/monthly', {from: shiftMonth(month, -5) + '-01', to: range.to}, signal),
            api.get('/analytics/spending-by-category', range, signal),
            api.get('/budgets', {month}, signal),
            api.get('/transactions', {...range, size: 5, page: 0}, signal)])
        return {summary, monthly, spending, budgets, recent}
    }, [month, refresh])
    if (remote.loading) return <Loading/>
    if (remote.error) return <ErrorState error={remote.error} retry={retry}/>
    const {summary, monthly, spending, budgets, recent} = remote.data
    return <div className="view-stack">
        <div className="kpi-grid">
            <Kpi label="Income" icon={ArrowDownLeft} tone="teal" value={money(summary.income)}
                 detail={'Income in ' + monthLabel(month, true)}/>
            <Kpi label="Expenses" icon={ArrowUpRight} tone="amber" value={money(summary.expenses)}
                 detail={'Expenses in ' + monthLabel(month, true)}/>
            <Kpi label="Net cash flow" icon={Wallet} tone={summary.netCashFlow >= 0 ? 'blue' : 'amber'}
                 value={money(summary.netCashFlow)} detail="Income minus expenses"/>
            <Kpi label="Savings rate" icon={Target} tone="violet" value={percent(summary.savingsRatePercent)}
                 detail={summary.income > 0 ? 'Net cash flow ÷ income' : 'No income in this period'}/>
        </div>
        <div className="charts-grid"><Panel title="Cash flow"
                                            subtitle="Income and expenses over six months"><CashFlowChart
            rows={monthly}/></Panel><Panel title="Spending by category" subtitle={monthLabel(month)}><SpendingChart
            rows={spending}/></Panel></div>
        <div className="detail-grid"><Panel title="Recent transactions"
                                            subtitle={summary.transactionCount.toLocaleString() + ' transactions in this period'}
                                            action={<button className="text-button"
                                                            onClick={() => navigate('transactions')}>View
                                                all <ArrowRight size={15}/></button>}><TransactionTable
            items={recent.items} compact/></Panel><Panel title="Budget overview" subtitle={monthLabel(month)}
                                                         action={<button className="text-button"
                                                                         onClick={() => navigate('budgets')}>View
                                                             budgets <ArrowRight size={15}/></button>}>{budgets.length ?
            <div
                className="budget-list compact-list">{[...budgets].sort((a, b) => b.utilizationPercent - a.utilizationPercent).slice(0, 3).map(b =>
                <BudgetMeter key={b.id} budget={b} compact/>)}</div> :
            <Empty message="No budgets for this month."/>}</Panel></div>
    </div>
}

const defaultFilters = {from: '', to: '', direction: '', accountId: '', categoryId: ''}

function Transactions({catalog, refresh, onNew, onEdit, onDelete, retry}) {
    const [filters, setFilters] = useState(defaultFilters), [search, setSearch] = useState(''), [appliedSearch, setAppliedSearch] = useState(''), [page, setPage] = useState(0), [size, setSize] = useState(15)
    useEffect(() => {
        const id = setTimeout(() => {
            setAppliedSearch(search);
            setPage(0)
        }, 300);
        return () => clearTimeout(id)
    }, [search])
    const valid = !filters.from || !filters.to || filters.from <= filters.to
    const remote = useRemote(signal => valid ? transactionsPage(filters, page, size, appliedSearch, signal) : Promise.resolve(null), [JSON.stringify(filters), page, size, appliedSearch, refresh, valid])
    const set = (key, value) => {
        setFilters(f => ({...f, [key]: value, ...(key === 'direction' ? {categoryId: ''} : {})}));
        setPage(0)
    }
    const clear = () => {
        setFilters(defaultFilters);
        setSearch('');
        setAppliedSearch('');
        setPage(0)
    }
    useEffect(() => {
        if (remote.data && page > 0 && page >= remote.data.totalPages) setPage(Math.max(0, remote.data.totalPages - 1))
    }, [remote.data, page])
    const data = remote.data
    return <div className="view-stack"><Panel title="All transactions"
                                              subtitle="Search, filter and manage your income and expenses"
                                              action={<button className="button primary" onClick={onNew}><Plus
                                                  size={17}/> Add transaction</button>}>
        <div className="filter-area">
            <div className="search-box"><Search size={18}/><input aria-label="Search transactions"
                                                                  placeholder="Search description, category or account…"
                                                                  value={search}
                                                                  onChange={e => setSearch(e.target.value)}/>{search &&
                <button className="icon-button" onClick={() => setSearch('')} aria-label="Clear search"><X size={15}/>
                </button>}</div>
            <div className="filter-grid"><label>Type<select value={filters.direction}
                                                            onChange={e => set('direction', e.target.value)}>
                <option value="">All types</option>
                <option value="INCOME">Income</option>
                <option value="EXPENSE">Expense</option>
            </select></label><label>Category<select value={filters.categoryId}
                                                    onChange={e => set('categoryId', e.target.value)}>
                <option value="">All categories</option>
                {catalog.categories.filter(c => !filters.direction || c.direction === filters.direction).map(c =>
                    <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Account<select
                value={filters.accountId} onChange={e => set('accountId', e.target.value)}>
                <option value="">All accounts</option>
                {catalog.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>From<input
                type="date" value={filters.from} max={filters.to || undefined}
                onChange={e => set('from', e.target.value)}/></label><label>To<input type="date" value={filters.to}
                                                                                     min={filters.from || undefined}
                                                                                     onChange={e => set('to', e.target.value)}/></label>
            </div>
            <div className="filter-end">
                <button className="text-button" onClick={clear}>Clear filters</button>
                {!valid && <span className="form-error">From date must be before or equal to To date.</span>}</div>
        </div>
        {remote.loading ? <Loading/> : remote.error ?
            <ErrorState error={remote.error} retry={retry}/> : valid && data ? <><TransactionTable items={data.items}
                                                                                                   onEdit={onEdit}
                                                                                                   onDelete={onDelete}/>
                <div className="pagination">
                    <span>{data.totalElements ? ((page * size + 1).toLocaleString() + '–' + Math.min((page + 1) * size, data.totalElements).toLocaleString() + ' of ' + data.totalElements.toLocaleString()) : '0 records'}</span>
                    <div><label>Rows <select aria-label="Rows per page" value={size} onChange={e => {
                        setSize(+e.target.value);
                        setPage(0)
                    }}>{[15, 25, 50].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
                        <button className="icon-button" disabled={page === 0} aria-label="Previous page"
                                onClick={() => setPage(p => p - 1)}><ChevronLeft size={18}/></button>
                        <span>Page {page + 1} of {Math.max(1, data.totalPages)}</span>
                        <button className="icon-button" disabled={page >= data.totalPages - 1} aria-label="Next page"
                                onClick={() => setPage(p => p + 1)}><ChevronRight size={18}/></button>
                    </div>
                </div>
            </> : null}</Panel></div>
}

function Budgets({month, refresh, onNew, onEdit, onDelete, retry}) {
    const remote = useRemote(signal => api.get('/budgets', {month}, signal), [month, refresh])
    if (remote.loading) return <Loading/>
    if (remote.error) return <ErrorState error={remote.error} retry={retry}/>
    const items = remote.data, planned = items.reduce((s, b) => s + Number(b.amount), 0),
        spent = items.reduce((s, b) => s + Number(b.spent), 0),
        over = items.filter(b => Number(b.utilizationPercent) > 100).length
    return <div className="view-stack">
        <div className="budget-kpis"><Kpi label="Total budgeted" value={money(planned)} icon={Target}
                                          detail={items.length + ' category budgets'}/><Kpi
            label="Spent in budgeted categories" value={money(spent)} icon={ArrowUpRight} tone="amber"
            detail={money(Math.abs(planned - spent)) + (planned - spent < 0 ? ' over combined limits' : ' left across limits')}/><Kpi
            label="Over-budget categories" value={over + ' / ' + items.length} icon={Activity} tone="violet"
            detail="Categories above their monthly limit"/></div>
        <Panel title="Category budgets" subtitle={monthLabel(month)}
               action={<button className="button primary" onClick={onNew}><Plus size={17}/> New budget
               </button>}>{items.length ?
            <div className="budget-grid">{items.map(b => <BudgetMeter key={b.id} budget={b} onEdit={onEdit}
                                                                      onDelete={onDelete}/>)}</div> :
            <Empty message="No budgets yet. Add a category budget to get started."/>}</Panel></div>
}

function Accounts({catalog}) {
    const total = catalog.accounts.reduce((s, a) => s + Number(a.balance), 0)
    return <div className="view-stack">
        <div className="account-total">
            <div><span>Combined account balance</span><strong>{money(total)}</strong><p>Opening balances + recorded
                income − recorded expenses</p></div>
            <Wallet size={40}/></div>
        <Panel title="Accounts"
               subtitle="Calculated balances across your fictional financial accounts">{catalog.accounts.length ?
            <div className="account-grid">{catalog.accounts.map(a => <div className="account-card" key={a.id}>
                <div className="account-card-top"><span className="account-icon"><CreditCard size={22}/></span><span
                    className="category-tag">{a.type.replaceAll('_', ' ')}</span></div>
                <h3>{a.name}</h3><strong>{money(a.balance)}</strong>
                <div className="account-opening"><span>Opening balance</span><span>{money(a.openingBalance)}</span>
                </div>
            </div>)}</div> : <Empty message="No accounts found."/>}</Panel><Panel title="Categories"
                                                                                  subtitle="Transaction classification">
        <div className="category-grid">{catalog.categories.map(c => <div key={c.id}><i
            className={'dot ' + (c.direction === 'INCOME' ? 'income' : 'expenses')}/><span>{c.name}</span><small>{c.direction.toLowerCase()}</small>
        </div>)}</div>
    </Panel></div>
}

const pageTitles = {
    overview: ['Financial overview', 'Track your income, spending and savings in one place.'],
    transactions: ['Transactions', 'View and manage activity across your accounts.'],
    budgets: ['Budgets', 'Monitor your monthly spending against category limits.'],
    accounts: ['Accounts', 'See your account balances and transaction categories.'],
    insights: ['Predictive insights', 'Explore spending forecasts, budget risk and unusual transactions.'],
    import: ['Import transactions', 'Add your own financial dataset with a validated CSV upload.']
}
export default function App() {
    const initial = location.hash.slice(1)
    const [view, setView] = useState(views.some(v => v.id === initial) ? initial : 'overview')
    const [month, setMonth] = useState(currentMonth()), [refresh, setRefresh] = useState(0), [modal, setModal] = useState(null), [toast, setToast] = useState(''), [mobileOpen, setMobileOpen] = useState(false)
    const navigate = id => {
        if (id === 'overview' && month > currentMonth()) setMonth(currentMonth());
        setView(id);
        location.hash = id;
        window.scrollTo({top: 0, behavior: 'instant'})
    }
    useEffect(() => {
        const handler = () => {
            const next = location.hash.slice(1);
            if (views.some(v => v.id === next)) {
                setView(next);
                if (next === 'overview') setMonth(m => m > currentMonth() ? currentMonth() : m)
            }
        };
        window.addEventListener('hashchange', handler);
        return () => window.removeEventListener('hashchange', handler)
    }, [])
    useEffect(() => {
        if (!toast) return;
        const id = setTimeout(() => setToast(''), 3500);
        return () => clearTimeout(id)
    }, [toast])
    const catalogState = useRemote(async signal => {
        const [accounts, categories] = await Promise.all([api.get('/accounts', {}, signal), api.get('/categories', {}, signal)]);
        return {accounts, categories}
    }, [refresh])
    const catalog = catalogState.data
    const retry = () => setRefresh(r => r + 1)
    const close = () => setModal(null)
    const complete = message => {
        close();
        setToast(message);
        retry()
    }
    const saveTx = async (body, id) => {
        await api.save('/transactions', body, id);
        complete(id ? 'Transaction updated' : 'Transaction created')
    }
    const saveBudget = async (body, id) => {
        await api.save('/budgets', body, id);
        setMonth(body.month);
        complete(id ? 'Budget updated' : 'Budget created')
    }
    const newTx = () => setModal({type: 'transaction'})
    const newBudget = () => setModal({type: 'budget'})
    return <div className="app-shell"><Sidebar view={view} navigate={navigate} connected={!!catalog}
                                               mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)}/>
        <main className="main-content">
            <div className="topbar">
                <div className="topbar-left">
                    <button className="icon-button mobile-menu" aria-label="Open navigation"
                            onClick={() => setMobileOpen(true)}><Menu size={22}/></button>
                    <span>FinanceFlow</span><ChevronRight
                    size={14}/><strong>{views.find(v => v.id === view).label}</strong></div>
                <button className="icon-button refresh-button" title="Refresh all data" aria-label="Refresh all data"
                        onClick={retry}><RefreshCw size={18}/></button>
                <span className="topbar-avatar">FF</span></div>
            <div className="page-content">
                <header className="page-heading">
                    <div><h1>{pageTitles[view][0]}</h1><p>{pageTitles[view][1]}</p></div>
                    <div className="heading-actions">{(view === 'overview' || view === 'budgets') &&
                        <MonthPicker value={month} onChange={setMonth}
                                     allowFuture={view === 'budgets'}/>} {view === 'overview' &&
                        <button className="button primary" disabled={!catalog} onClick={newTx}><Plus size={18}/> Add
                            transaction</button>}</div>
                </header>
                {catalogState.loading && !catalog ? <Loading/> : catalogState.error ?
                    <ErrorState error={catalogState.error} retry={retry}/> : view === 'overview' ?
                        <Overview month={month > currentMonth() ? currentMonth() : month} refresh={refresh}
                                  navigate={navigate} retry={retry}/> : view === 'transactions' ?
                            <Transactions catalog={catalog} refresh={refresh} onNew={newTx}
                                          onEdit={record => setModal({type: 'transaction', record})}
                                          onDelete={record => setModal({type: 'deleteTransaction', record})}
                                          retry={retry}/> : view === 'budgets' ?
                                <Budgets month={month} refresh={refresh} onNew={newBudget}
                                         onEdit={record => setModal({type: 'budget', record})}
                                         onDelete={record => setModal({type: 'deleteBudget', record})}
                                         retry={retry}/> : view === 'insights' ?
                                    <Insights refresh={refresh}/> : view === 'import' ?
                                        <CsvImport catalog={catalog} onImported={retry} navigate={navigate}/> :
                                        <Accounts catalog={catalog}/>}
                <footer className="page-footer"><span>FinanceFlow · Local analytics workspace</span><span>All amounts in USD</span>
                </footer>
            </div>
        </main>
        {catalog && modal?.type === 'transaction' &&
            <TransactionForm record={modal.record} accounts={catalog.accounts} categories={catalog.categories}
                             onSave={saveTx} onClose={close}/>}
        {catalog && modal?.type === 'budget' &&
            <BudgetForm record={modal.record} month={month} categories={catalog.categories} onSave={saveBudget}
                        onClose={close}/>}
        {modal?.type === 'deleteTransaction' && <DeleteModal title="Delete transaction?"
                                                             description={'This permanently removes “' + modal.record.description + '” from the database.'}
                                                             onClose={close} onConfirm={async () => {
            await api.remove('/transactions', modal.record.id);
            complete('Transaction deleted')
        }}/>}
        {modal?.type === 'deleteBudget' && <DeleteModal title="Delete budget?"
                                                        description={'This removes the ' + modal.record.categoryName + ' budget for ' + monthLabel(modal.record.month) + '. Existing transactions are not deleted.'}
                                                        onClose={close} onConfirm={async () => {
            await api.remove('/budgets', modal.record.id);
            complete('Budget deleted')
        }}/>}
        {toast && <div className="toast" role="status"><CheckCircle2 size={20}/>{toast}
            <button className="icon-button" aria-label="Dismiss notification" onClick={() => setToast('')}><X
                size={16}/></button>
        </div>}</div>
}
