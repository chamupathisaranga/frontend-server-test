import { useCallback, useEffect, useMemo, useState } from 'react'

// const API_BASE = (import.meta.env.VITE_API_URL)
const API_BASE = import.meta.env.VITE_API_URL;

const EMPTY_FORM = { name: '', email: '', position: '', salary: '' }
console.log("API_BASE" ,API_BASE)
async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  })

  const raw = await response.text()
  let data = null
  try { data = raw ? JSON.parse(raw) : null } catch { data = raw }

  if (!response.ok) {
    const message = typeof data === 'string'
      ? data
      : data?.message || `Request failed (${response.status})`
    throw new Error(Array.isArray(message) ? message.join(', ') : message)
  }
  return data
}

function money(value) {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return '—'
  return new Intl.NumberFormat('en-LK', {
    style: 'currency', currency: 'LKR', maximumFractionDigits: 0,
  }).format(amount)
}

function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'E'
}

function EmployeeModal({ employee, onClose, onSave, saving, error }) {
  const [form, setForm] = useState(employee
    ? { name: employee.name || '', email: employee.email || '', position: employee.position || '', salary: String(employee.salary ?? '') }
    : EMPTY_FORM)

  function update(event) {
    setForm(current => ({ ...current, [event.target.name]: event.target.value }))
  }

  function submit(event) {
    event.preventDefault()
    onSave({
      name: form.name.trim(),
      email: form.email.trim(),
      position: form.position.trim(),
      salary: Number(form.salary),
    })
  }

  return (
    <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-heading">
          <div>
            <p className="eyebrow">{employee ? 'EMPLOYEE DETAILS' : 'NEW TEAM MEMBER'}</p>
            <h2 id="modal-title">{employee ? 'Edit employee' : 'Add employee'}</h2>
            <p className="muted">Enter the employee information below.</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close dialog">×</button>
        </div>
        <form onSubmit={submit} className="employee-form">
          <label>Full name
            <input name="name" value={form.name} onChange={update} placeholder="e.g. Alex Morgan" required maxLength="100" />
          </label>
          <label>Email address
            <input name="email" type="email" value={form.email} onChange={update} placeholder="alex@company.com" required />
          </label>
          <label>Position
            <input name="position" value={form.position} onChange={update} placeholder="e.g. Software Engineer" required maxLength="100" />
          </label>
          <label>Annual salary (USD)
            <input name="salary" type="number" min="0" step="0.01" value={form.salary} onChange={update} placeholder="65000" required />
          </label>
          {error && <div className="form-error">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="button button-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={saving}>
              {saving ? 'Saving…' : employee ? 'Save changes' : 'Add employee'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function App() {
  const [employees, setEmployees] = useState([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [query, setQuery] = useState('')
  const [modalEmployee, setModalEmployee] = useState(undefined)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [deletingId, setDeletingId] = useState(null)

  const loadEmployees = useCallback(async () => {
    setLoading(true)
    setPageError('')
    try {
      const result = await apiRequest('/employees')
      setEmployees(Array.isArray(result) ? result : result?.data || [])
    } catch (error) {
      setPageError(`${error.message}. Check that the NestJS API is running and VITE_API_URL is correct.`)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadEmployees() }, [loadEmployees])

  const filteredEmployees = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return employees
    return employees.filter(employee =>
      [employee.name, employee.email, employee.position].some(value => String(value || '').toLowerCase().includes(term))
    )
  }, [employees, query])

  const totalPayroll = employees.reduce((sum, employee) => sum + (Number(employee.salary) || 0), 0)

  function openCreate() {
    setFormError('')
    setModalEmployee(null)
  }

  function openEdit(employee) {
    setFormError('')
    setModalEmployee(employee)
  }

  async function saveEmployee(payload) {
    setSaving(true)
    setFormError('')
    try {
      if (modalEmployee?.id != null) {
        await apiRequest(`/employees/${modalEmployee.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        await apiRequest('/employees', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }
      setModalEmployee(undefined)
      await loadEmployees()
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function deleteEmployee(employee) {
    if (!window.confirm(`Delete ${employee.name}? This action cannot be undone.`)) return
    setDeletingId(employee.id)
    setPageError('')
    try {
      await apiRequest(`/employees/${employee.id}`, { method: 'DELETE' })
      await loadEmployees()
    } catch (error) {
      setPageError(error.message)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="EmployeeHub home">
          <span className="brand-mark">E</span>
          <span>employee<span className="brand-light">hub</span></span>
        </a>
        <div className="side-label">WORKSPACE</div>
        <a className="nav-item active" href="#employees"><span className="nav-icon">▦</span> Employees</a>
        <div className="sidebar-bottom">
          <div className="api-indicator"><span className="status-dot" /> API connection</div>
          <p>Connected through your NestJS backend.</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> <strong>Employees</strong></div>
          <div className="profile">
            <div className="profile-avatar">AD</div>
            <div><strong>Admin</strong><small>Workspace</small></div>
          </div>
        </header>

        <section className="page-content" id="employees">
          <div className="page-heading">
            <div>
              <p className="eyebrow">PEOPLE &amp; CULTURE</p>
              <h1>Employees</h1>
              <p className="muted">Manage your team members and their information.</p>
            </div>
            <button className="button button-primary add-button" onClick={openCreate}><span>＋</span> Add employee</button>
          </div>

          <div className="stats-grid">
            <article className="stat-card">
              <div className="stat-top"><span>Total employees</span><span className="stat-icon violet">♙</span></div>
              <strong>{employees.length}</strong>
              <small>People in your team</small>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Total annual payroll</span><span className="stat-icon blue">$</span></div>
              <strong>{money(totalPayroll)}</strong>
              <small>Combined employee salaries</small>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Departments / roles</span><span className="stat-icon orange">◇</span></div>
              <strong>{new Set(employees.map(employee => employee.position).filter(Boolean)).size}</strong>
              <small>Unique position titles</small>
            </article>
          </div>

          <section className="table-card">
            <div className="table-heading">
              <div><h2>All employees</h2><p className="muted">A list of everyone currently in your employee directory.</p></div>
              <div className="table-tools">
                <div className="search-box"><span>⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search employees…" aria-label="Search employees" /></div>
                <button className="button button-secondary refresh-button" onClick={loadEmployees} disabled={loading}>↻ <span>Refresh</span></button>
              </div>
            </div>

            {pageError && <div className="alert-error"><strong>Could not load data</strong><span>{pageError}</span></div>}

            <div className="table-wrap">
              <table>
                <thead><tr><th>EMPLOYEE</th><th>POSITION</th><th>EMAIL ADDRESS</th><th>SALARY</th><th className="actions-heading">ACTIONS</th></tr></thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan="5" className="empty-state"><span className="spinner" /> Loading employees…</td></tr>
                  ) : filteredEmployees.length === 0 ? (
                    <tr><td colSpan="5" className="empty-state">{query ? 'No employees match your search.' : 'No employees yet. Add your first employee to get started.'}</td></tr>
                  ) : filteredEmployees.map(employee => (
                    <tr key={employee.id}>
                      <td><div className="employee-cell"><div className="employee-avatar">{initials(employee.name)}</div><div><strong>{employee.name}</strong><small>ID: {employee.id}</small></div></div></td>
                      <td><span className="position-pill">{employee.position}</span></td>
                      <td className="email-cell">{employee.email}</td>
                      <td className="salary-cell">{money(employee.salary)}</td>
                      <td><div className="row-actions">
                        <button className="action-button edit" onClick={() => openEdit(employee)} title="Edit employee" aria-label={`Edit ${employee.name}`}>✎</button>
                        <button className="action-button delete" onClick={() => deleteEmployee(employee)} disabled={deletingId === employee.id} title="Delete employee" aria-label={`Delete ${employee.name}`}>{deletingId === employee.id ? '…' : '⌫'}</button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="table-footer"><span>Showing {filteredEmployees.length} of {employees.length} employees</span><span>Employee directory</span></div>
          </section>
          <footer className="footer">EmployeeHub <span>·</span> Employee management dashboard</footer>
        </section>
      </main>

      {modalEmployee !== undefined && (
        <EmployeeModal
          employee={modalEmployee}
          onClose={() => setModalEmployee(undefined)}
          onSave={saveEmployee}
          saving={saving}
          error={formError}
        />
      )}
    </div>
  )
}

export default App
