import React, {useState} from 'react'
import {AlertTriangle, CheckCircle2, Download, FileSpreadsheet, FileUp, ArrowRight, Upload, X} from 'lucide-react'
import {Panel} from './components.jsx'
import {localDate} from './format.js'
import './csv-import.css'

const MAX_FILE = 1_000_000
const quote = v => '"' + String(v ?? '').replaceAll('"', '""') + '"'

function downloadTemplate(catalog) {
    const account = catalog.accounts[0]?.name || 'Demo Checking'
    const expense = catalog.categories.find(c => c.direction === 'EXPENSE')
    const income = catalog.categories.find(c => c.direction === 'INCOME')
    const rows = []
    if (expense) rows.push([localDate(), 'Example grocery purchase', '24.95', account, expense.name, 'EXPENSE'])
    if (income) rows.push([localDate(), 'Example freelance payment', '125.00', account, income.name, 'INCOME'])
    const text = 'date,description,amount,account,category,direction\r\n' + rows.map(r => r.map(quote).join(',')).join('\r\n') + '\r\n'
    const url = URL.createObjectURL(new Blob([text], {type: 'text/csv;charset=utf-8'}))
    const a = document.createElement('a');
    a.href = url;
    a.download = 'financeflow-import-template.csv';
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function upload(file, preview) {
    const body = new FormData();
    body.append('file', file)
    const response = await fetch('/api/imports/transactions?preview=' + preview, {method: 'POST', body})
    if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(result?.message || 'Upload failed (' + response.status + '). Ensure the updated backend is running.')
    }
    return response.json()
}

export default function CsvImport({catalog, onImported, navigate}) {
    const [file, setFile] = useState(null), [result, setResult] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false), [filter, setFilter] = useState('ALL'), [page, setPage] = useState(0)
    const choose = f => {
        setResult(null);
        setError('');
        setFilter('ALL');
        setPage(0)
        if (!f) {
            setFile(null);
            return
        }
        if (f.size > MAX_FILE) {
            setError('CSV must be no larger than 1 MB.');
            setFile(null);
            return
        }
        if (!f.name.toLowerCase().endsWith('.csv')) {
            setError('Select a .csv file.');
            setFile(null);
            return
        }
        setFile(f)
    }
    const execute = async preview => {
        if (!file || busy) return
        setBusy(true);
        setError('')
        try {
            const r = await upload(file, preview);
            setResult(r);
            setFilter('ALL');
            setPage(0)
            if (r.status === 'IMPORTED') onImported()
        } catch (e) {
            setError(e.message);
            if (preview) setResult(null)
        } finally {
            setBusy(false)
        }
    }
    const rows = result?.rows?.filter(r => filter === 'ALL' || r.status === filter) || []
    const pageSize = 15, pages = Math.max(1, Math.ceil(rows.length / pageSize))
    return <div className="view-stack import-view">
        <div className="import-grid"><Panel title="Upload transactions" subtitle="Step 1 · Choose a UTF-8 CSV file">
            <div className="import-body">
                <label className="drop-zone" onDragOver={e => e.preventDefault()} onDrop={e => {
                    e.preventDefault();
                    if (!busy) choose(e.dataTransfer.files[0])
                }}>
                    <input type="file" accept=".csv,text/csv" aria-label="Choose CSV file" disabled={busy}
                           onChange={e => {
                               choose(e.target.files[0]);
                               e.target.value = ''
                           }}/>
                    <span className="drop-icon"><FileUp
                        size={25}/></span><strong>{file ? 'Replace CSV file' : 'Click to choose or drop a CSV'}</strong><span>Up to 1 MB and 1,000 records</span>
                </label>
                {file && <div className="selected-file"><FileSpreadsheet size={21}/>
                    <div><strong>{file.name}</strong><small>{Math.max(1, Math.round(file.size / 1024))} KB</small></div>
                    <button className="icon-button" disabled={busy} onClick={() => choose(null)}
                            aria-label="Remove file"><X size={18}/></button>
                </div>}
                <div className="import-actions">
                    <button className="button primary" disabled={!file || busy} onClick={() => execute(true)}><Upload
                        size={16}/>{busy ? 'Processing…' : 'Preview and validate'}</button>
                    <button className="button secondary" disabled={busy} onClick={() => downloadTemplate(catalog)}>
                        <Download size={16}/> Download template
                    </button>
                </div>
            </div>
        </Panel>
            <Panel title="CSV format" subtitle="Use the exact column order below">
                <div className="import-body">
                    <div className="csv-header">date,description,amount,account,category,direction</div>
                    <ul className="import-list">
                        <li>Dates use YYYY-MM-DD; no future dates.</li>
                        <li>Amounts are positive USD numbers with up to two decimal places.</li>
                        <li>Use an existing account and category name (case-sensitive).</li>
                        <li>Direction must be INCOME or EXPENSE and match the category.</li>
                    </ul>
                    <details className="import-lookup">
                        <summary>View available accounts and categories</summary>
                        <div><strong>Accounts</strong>
                            <p>{catalog.accounts.map(a => a.name).join(' · ') || 'No accounts'}</p><strong>Expense
                                categories</strong>
                            <p>{catalog.categories.filter(c => c.direction === 'EXPENSE').map(c => c.name).join(' · ') || 'None'}</p>
                            <strong>Income categories</strong>
                            <p>{catalog.categories.filter(c => c.direction === 'INCOME').map(c => c.name).join(' · ') || 'None'}</p>
                        </div>
                    </details>
                </div>
            </Panel></div>
        {error && <div className="error-state" role="alert"><AlertTriangle size={21}/>
            <div><strong>CSV upload failed</strong><p>{error}</p></div>
        </div>}
        {result && <Panel title="Validation results"
                          subtitle={result.status === 'IMPORTED' ? 'Import finished' : 'Step 2 · Review records before committing'}
                          action={<span
                              className={'import-pill ' + (result.invalidRows ? 'invalid' : 'ready')}>{result.totalRows} records</span>}>
            <div className="import-body">
                <div className="import-stats">
                    <div>
                        <span>{result.status === 'IMPORTED' ? 'Imported' : 'Ready to import'}</span><strong>{result.status === 'IMPORTED' ? result.importedRows : result.readyRows}</strong>
                    </div>
                    <div><span>Duplicates skipped</span><strong>{result.duplicateRows}</strong></div>
                    <div><span>Invalid</span><strong>{result.invalidRows}</strong></div>
                </div>
                {result.status === 'IMPORTED' ?
                    <div className="import-feedback good" role="status"><CheckCircle2 size={20}/>
                        <div><strong>{result.importedRows} transactions saved</strong><p>Duplicates were skipped.
                            Refresh analytics in Insights to update predictions.</p></div>
                        <button className="text-button" onClick={() => navigate('transactions')}>View
                            transactions <ArrowRight size={15}/></button>
                    </div> : result.invalidRows > 0 ?
                        <div className="import-feedback bad" role="alert"><AlertTriangle size={20}/>
                            <div><strong>Fix invalid records before importing</strong><p>No transactions were saved.
                                Correct the CSV and upload it again.</p></div>
                        </div> :
                        <p className="import-feedback good"><CheckCircle2 size={18}/>Preview only. No transactions have
                            been saved yet.</p>}
                <div className="import-filter"><label>Show <select value={filter} onChange={e => {
                    setFilter(e.target.value);
                    setPage(0)
                }}>
                    <option value="ALL">All records</option>
                    <option value="READY">{result.status === 'IMPORTED' ? 'Imported' : 'Ready'}</option>
                    <option value="DUPLICATE">Duplicates</option>
                    <option value="INVALID">Invalid</option>
                </select></label><span>{rows.length} matching records</span></div>
            </div>
            <div className="table-scroll">
                <table className="import-table">
                    <thead>
                    <tr>
                        <th>Record</th>
                        <th>Date</th>
                        <th>Description</th>
                        <th>Account / category</th>
                        <th className="numeric">Amount</th>
                        <th>Status</th>
                    </tr>
                    </thead>
                    <tbody>{rows.slice(page * pageSize, (page + 1) * pageSize).map(r => <tr key={r.record}>
                        <td>{r.record}</td>
                        <td className="nowrap">{r.date}</td>
                        <td>{r.description}</td>
                        <td>{r.account}<small>{r.category} · {r.direction}</small></td>
                        <td className="numeric">{r.amount}</td>
                        <td><span
                            className={'import-pill ' + r.status.toLowerCase()}>{result.status === 'IMPORTED' && r.status === 'READY' ? 'IMPORTED' : r.status}</span><small>{r.message}</small>
                        </td>
                    </tr>)}{!rows.length && <tr>
                        <td colSpan={6}>No matching records.</td>
                    </tr>}</tbody>
                </table>
            </div>
            <div className="import-bottom">
                <div className="import-pager">
                    <button className="button secondary" disabled={!page} onClick={() => setPage(p => p - 1)}>Previous
                    </button>
                    <span>Page {page + 1} of {pages}</span>
                    <button className="button secondary" disabled={page + 1 >= pages}
                            onClick={() => setPage(p => p + 1)}>Next
                    </button>
                </div>
                {result.status !== 'IMPORTED' && <button className="button primary"
                                                         disabled={busy || result.invalidRows > 0 || result.readyRows === 0}
                                                         onClick={() => execute(false)}>{busy ? 'Importing…' : 'Import ' + result.readyRows + ' transactions'}</button>}
            </div>
            <p className="import-foot">Exact matching date, description, amount, account and category records are
                skipped; legitimate identical transactions can be entered manually. All invalid rows block the
                import.</p>
        </Panel>}
    </div>
}
