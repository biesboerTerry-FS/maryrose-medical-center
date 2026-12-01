import { useEffect, useMemo, useState } from 'react'

const USERS = {
  staff: { email: 'staff@maryrose.demo', password: 'demo1234', role: 'staff', name: 'Demo Staff' },
  admin: { email: 'admin@maryrose.demo', password: 'demo1234', role: 'admin', name: 'Demo Admin' },
}
const EMPTY = {
  firstName: '', lastName: '', dob: '', sex: '', phone: '', email: '',
  address: { line1: '', line2: '', city: '', state: '', zip: '' },
  emergencyContact: { name: '', relationship: '', phone: '' },
  insurance: { provider: '', memberId: '', groupNumber: '', plan: '', subscriberName: '' },
  allergies: '', conditions: '', medications: '',
  diagnosisCodes: [], symptomCodes: [], resolutionCodes: [],
  reason: '', priority: 'Standard', status: 'Checked in',
  historyNote: '',
  billing: { charges: 0, adjustments: 0, payments: 0 },
}

const CODE_CATALOG = {
  diagnosis: [
    { code:'J11.1', description:'Influenza with other respiratory manifestations' },
    { code:'J06.9', description:'Acute upper respiratory infection, unspecified' },
    { code:'I10', description:'Essential (primary) hypertension' },
    { code:'I20.9', description:'Angina pectoris, unspecified' },
    { code:'E11.9', description:'Type 2 diabetes mellitus without complications' },
    { code:'G43.909', description:'Migraine, unspecified, not intractable' },
    { code:'S93.401A', description:'Sprain of unspecified ligament of right ankle, initial encounter' },
    { code:'M54.5', description:'Low back pain' },
    { code:'J45.909', description:'Unspecified asthma, uncomplicated' },
    { code:'N39.0', description:'Urinary tract infection, site not specified' },
    { code:'R10.9', description:'Unspecified abdominal pain' },
    { code:'K21.9', description:'Gastro-esophageal reflux disease without esophagitis' },
  ],
  symptom: [
    { code:'R07.9', description:'Chest pain, unspecified' },
    { code:'R50.9', description:'Fever, unspecified' },
    { code:'R05.9', description:'Cough, unspecified' },
    { code:'R51.9', description:'Headache, unspecified' },
    { code:'R06.02', description:'Shortness of breath' },
    { code:'R11.2', description:'Nausea with vomiting, unspecified' },
    { code:'R42', description:'Dizziness and giddiness' },
    { code:'M25.571', description:'Pain in right ankle and joints of right foot' },
    { code:'R53.83', description:'Other fatigue' },
    { code:'R19.7', description:'Diarrhea, unspecified' },
  ],
  resolution: [
    { code:'Z09', description:'Encounter for follow-up examination after completed treatment' },
    { code:'Z71.89', description:'Other specified counseling' },
    { code:'Z76.89', description:'Persons encountering health services in other specified circumstances' },
    { code:'RES-01', description:'Symptoms resolved - discharged home' },
    { code:'RES-02', description:'Referred to specialist' },
    { code:'RES-03', description:'Prescribed medication and follow-up' },
    { code:'RES-04', description:'Transferred for higher level of care' },
    { code:'RES-05', description:'Observation complete - no acute findings' },
  ],
}
const LEDGER_EMPTY = { type: 'charge', amount: '', reason: '', note: '' }

const fmtMoney = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(n || 0))
const fmtDate = (d) => d ? new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
const fmtTime = (d) => d ? new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—'
const fmtDateTime = (d) => d ? `${fmtDate(d)} ${fmtTime(d)}` : '—'
const toList = (v) => String(v || '').split(',').map(s => s.trim()).filter(Boolean)
const fromList = (v) => Array.isArray(v) ? v.join(', ') : ''

function parseForm(f) {
  return {
    firstName: f.firstName.trim(), lastName: f.lastName.trim(), dob: f.dob, sex: f.sex, phone: f.phone, email: f.email,
    address: { ...f.address }, emergencyContact: { ...f.emergencyContact }, insurance: { ...f.insurance },
    allergies: toList(f.allergies), conditions: toList(f.conditions), medications: toList(f.medications),
    diagnosisCodes: f.diagnosisCodes || [], symptomCodes: f.symptomCodes || [], resolutionCodes: f.resolutionCodes || [],
    reason: f.reason, priority: f.priority, status: f.status,
    history: f.historyNote.trim() ? [{ type: 'intake', summary: f.historyNote.trim(), provider: 'Intake Staff', date: new Date().toISOString() }] : [],
    billing: { charges: Number(f.billing.charges || 0), adjustments: Number(f.billing.adjustments || 0), payments: Number(f.billing.payments || 0), ledger: [] },
  }
}

async function api(path, opts) {
  const r = await fetch(path, opts)
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(data.error || 'Request failed')
  return data
}

export default function App() {
  const [auth, setAuth] = useState(() => { try { return JSON.parse(localStorage.getItem('maryrose_auth') || 'null') } catch { return null } })
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [authErr, setAuthErr] = useState('')
  const [tab, setTab] = useState('queue')
  const [queue, setQueue] = useState([]); const [patients, setPatients] = useState([]); const [statuses, setStatuses] = useState([]); const [priorities, setPriorities] = useState(['Routine','Standard','Urgent']); const [stats, setStats] = useState(null)
  const [form, setForm] = useState(EMPTY); const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [loading, setLoading] = useState(true); const [q, setQ] = useState('')
  const [selectedId, setSelectedId] = useState(null); const [detail, setDetail] = useState(null); const [detailLoading, setDetailLoading] = useState(false)
  const [ledger, setLedger] = useState(LEDGER_EMPTY); const [ledgerMsg, setLedgerMsg] = useState(''); const [ledgerErr, setLedgerErr] = useState('')

  const canStaff = !!auth
  const isAdmin = auth?.role === 'admin'

  async function load() {
    setLoading(true)
    try {
      const [qres, pres, sres] = await Promise.all([
        api('/api/queue'),
        api('/api/patients?q=' + encodeURIComponent(q)),
        api('/api/stats'),
      ])
      setQueue(qres.patients || []); setPatients(pres.patients || []); setStatuses(pres.statuses || qres.statuses || []); setPriorities(pres.priorities || ['Routine','Standard','Urgent']); setStats(sres)
      if (selectedId) {
        const found = (pres.patients || []).find(p => p.id === selectedId)
        if (found) setDetail(found)
      }
    } finally { setLoading(false) }
  }
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t) }, [q])

  async function openDetail(id) {
    setSelectedId(id); setDetailLoading(true); setLedgerMsg(''); setLedgerErr('')
    try { setDetail(await api('/api/patients/' + id)) } finally { setDetailLoading(false) }
  }
  function closeDetail() { setSelectedId(null); setDetail(null); setLedger(LEDGER_EMPTY); setLedgerMsg(''); setLedgerErr('') }

  function signIn(e) {
    e?.preventDefault(); setAuthErr('')
    const u = Object.values(USERS).find(x => x.email === email.trim().toLowerCase() && x.password === password)
    if (!u) { setAuthErr('Invalid credentials. Use demo credentials below.'); return }
    localStorage.setItem('maryrose_auth', JSON.stringify(u)); setAuth(u); setTab(u.role === 'admin' ? 'admin' : 'staff')
  }
  function enterDemo(role = 'staff') { const u = USERS[role]; localStorage.setItem('maryrose_auth', JSON.stringify(u)); setAuth(u); setTab(role === 'admin' ? 'admin' : 'staff') }
  function signOut() { localStorage.removeItem('maryrose_auth'); setAuth(null); setTab('queue'); closeDetail() }

  async function submit(e) {
    e.preventDefault(); setErr(''); setMsg('')
    try {
      await api('/api/patients', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(parseForm(form)) })
      setForm(EMPTY); setMsg('Patient added to queue.'); setTab('staff'); await load()
    } catch (e) { setErr(e.message) }
  }
  async function update(id, patch) { await api(`/api/patients/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) }); await load(); if (selectedId === id) await openDetail(id) }
  async function resetDemo() { await api('/api/demo/reset', { method: 'POST' }); closeDetail(); await load() }
  async function addLedger(e) {
    e.preventDefault(); setLedgerErr(''); setLedgerMsg('')
    if (!detail) return
    const amount = Number(ledger.amount)
    if (!Number.isFinite(amount) || amount <= 0) { setLedgerErr('Amount must be greater than 0.'); return }
    try {
      const updated = await api(`/api/patients/${detail.id}/billing/ledger`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...ledger, amount }) })
      setDetail(updated); setLedger(LEDGER_EMPTY); setLedgerMsg('Billing entry added.'); await load()
    } catch (e) { setLedgerErr(e.message) }
  }

  const activePatients = useMemo(() => patients.filter(p => p.status !== 'Discharged'), [patients])
  const visibleTabs = [{ id: 'queue', label: 'Patient queue' }, { id: 'staff', label: 'Staff intake & triage' }, { id: 'admin', label: 'Admin dashboard' }]

  return (
    <div className="wrap">
      <div className="card header">
        <div className="brand"><h1>MaryRose Medical Center</h1><p>Clinical intake, triage, demographics, billing, and admin operations</p></div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="tabs">{visibleTabs.map(t => <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>)}</div>
          {auth ? <><span className="muted" style={{ fontSize: '.8rem' }}>{auth.name} ({auth.role})</span><button className="btn secondary" onClick={signOut}>Sign out</button></> : null}
        </div>
      </div>

      {tab === 'queue' && (
        <div className="card panel">
          <h2>Current queue</h2>
          <p className="muted" style={{ marginTop: 0 }}>For privacy, the public queue displays first name and last initial only. Staff can sign in for full patient details.</p>
          {loading ? <p className="muted">Loading queue…</p> : queue.length ? queue.map(p => (
            <div className="row" key={p.id}>
              <div><div className="name">{p.name}</div><div className="sub">Checked in {fmtTime(p.createdAt)}</div></div>
              <span className={`pill ${p.priority}`}>{p.priority}</span>
              <span className="pill status">{p.status}</span>
            </div>
          )) : <p className="muted">No patients currently waiting.</p>}
        </div>
      )}

      {tab === 'staff' && !canStaff && <AuthCard authErr={authErr} email={email} password={password} setEmail={setEmail} setPassword={setPassword} signIn={signIn} enterDemo={enterDemo} />}
      {tab === 'staff' && canStaff && (
        <div className="grid" style={{ gap: 16 }}>
          <div className="card panel">
            <h2>New intake</h2>
            <p className="muted" style={{ marginTop: 0 }}>Capture demographics, insurance, clinical context, and initial billing details. Public queue will still show first name + last initial only.</p>
            <form onSubmit={submit}>
              <div className="section-title" style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}>Patient demographics</div>
              <div className="two">
                <Field label="First name"><input value={form.firstName} onChange={e => setForm({ ...form, firstName: e.target.value })} required /></Field>
                <Field label="Last name"><input value={form.lastName} onChange={e => setForm({ ...form, lastName: e.target.value })} required /></Field>
              </div>
              <div className="three">
                <Field label="Date of birth"><input type="date" value={form.dob} onChange={e => setForm({ ...form, dob: e.target.value })} /></Field>
                <Field label="Sex"><select value={form.sex} onChange={e => setForm({ ...form, sex: e.target.value })}><option value="">Select</option><option>Female</option><option>Male</option><option>Non-binary</option><option>Other</option><option>Prefer not to say</option></select></Field>
                <Field label="Phone"><input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></Field>
              </div>
              <div className="two">
                <Field label="Email"><input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></Field>
                <Field label="Reason for visit"><input value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} /></Field>
              </div>
              <div className="section-title">Address</div>
              <Field label="Address line 1"><input value={form.address.line1} onChange={e => setForm({ ...form, address: { ...form.address, line1: e.target.value } })} /></Field>
              <Field label="Address line 2"><input value={form.address.line2} onChange={e => setForm({ ...form, address: { ...form.address, line2: e.target.value } })} /></Field>
              <div className="three">
                <Field label="City"><input value={form.address.city} onChange={e => setForm({ ...form, address: { ...form.address, city: e.target.value } })} /></Field>
                <Field label="State"><input value={form.address.state} onChange={e => setForm({ ...form, address: { ...form.address, state: e.target.value } })} /></Field>
                <Field label="ZIP"><input value={form.address.zip} onChange={e => setForm({ ...form, address: { ...form.address, zip: e.target.value } })} /></Field>
              </div>
              <div className="section-title">Emergency contact</div>
              <div className="three">
                <Field label="Name"><input value={form.emergencyContact.name} onChange={e => setForm({ ...form, emergencyContact: { ...form.emergencyContact, name: e.target.value } })} /></Field>
                <Field label="Relationship"><input value={form.emergencyContact.relationship} onChange={e => setForm({ ...form, emergencyContact: { ...form.emergencyContact, relationship: e.target.value } })} /></Field>
                <Field label="Phone"><input value={form.emergencyContact.phone} onChange={e => setForm({ ...form, emergencyContact: { ...form.emergencyContact, phone: e.target.value } })} /></Field>
              </div>
              <div className="section-title">Insurance</div>
              <div className="two">
                <Field label="Provider"><input value={form.insurance.provider} onChange={e => setForm({ ...form, insurance: { ...form.insurance, provider: e.target.value } })} /></Field>
                <Field label="Plan"><input value={form.insurance.plan} onChange={e => setForm({ ...form, insurance: { ...form.insurance, plan: e.target.value } })} /></Field>
              </div>
              <div className="three">
                <Field label="Member ID"><input value={form.insurance.memberId} onChange={e => setForm({ ...form, insurance: { ...form.insurance, memberId: e.target.value } })} /></Field>
                <Field label="Group #"><input value={form.insurance.groupNumber} onChange={e => setForm({ ...form, insurance: { ...form.insurance, groupNumber: e.target.value } })} /></Field>
                <Field label="Subscriber"><input value={form.insurance.subscriberName} onChange={e => setForm({ ...form, insurance: { ...form.insurance, subscriberName: e.target.value } })} /></Field>
              </div>
              <div className="section-title">Clinical & billing</div>
              <div className="three">
                <Field label="Allergies (comma separated)"><input value={form.allergies} onChange={e => setForm({ ...form, allergies: e.target.value })} placeholder="Penicillin, Latex" /></Field>
                <Field label="Conditions"><input value={form.conditions} onChange={e => setForm({ ...form, conditions: e.target.value })} placeholder="Hypertension" /></Field>
                <Field label="Medications"><input value={form.medications} onChange={e => setForm({ ...form, medications: e.target.value })} placeholder="Lisinopril 10mg" /></Field>
              </div>
              <Field label="Initial history / intake note"><textarea rows="3" value={form.historyNote} onChange={e => setForm({ ...form, historyNote: e.target.value })} placeholder="Brief intake note, relevant history, or triage observation" /></Field>
              <div className="section-title">Diagnosis, symptoms & resolution codes</div>
              <div className="three">
                <CodePicker label="Diagnosis codes" kind="diagnosis" selected={form.diagnosisCodes} onChange={v => setForm({ ...form, diagnosisCodes: v })} />
                <CodePicker label="Symptom codes" kind="symptom" selected={form.symptomCodes} onChange={v => setForm({ ...form, symptomCodes: v })} />
                <CodePicker label="Resolution codes" kind="resolution" selected={form.resolutionCodes} onChange={v => setForm({ ...form, resolutionCodes: v })} />
              </div>
              <div className="three">
                <Field label="Priority"><select value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>{priorities.map(p => <option key={p}>{p}</option>)}</select></Field>
                <Field label="Status"><select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>{statuses.map(s => <option key={s}>{s}</option>)}</select></Field>
                <Field label="Initial charge ($)"><input type="number" min="0" step="0.01" value={form.billing.charges} onChange={e => setForm({ ...form, billing: { ...form.billing, charges: e.target.value } })} /></Field>
              </div>
              {err && <div className="error">{err}</div>}
              {msg && <div className="success">{msg}</div>}
              <div className="toolbar"><button className="btn" type="submit">Add patient</button><button type="button" className="btn secondary" onClick={() => { setForm(EMPTY); setErr(''); setMsg('') }}>Clear form</button></div>
            </form>
          </div>

          <div className="card panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div><h2 style={{ marginBottom: 4 }}>Triage board</h2><p className="muted" style={{ margin: 0 }}>Signed in as {auth.name}. Select a patient for full demographics, history, insurance, and billing.</p></div>
              <div className="toolbar"><button className="btn secondary small" onClick={load}>Refresh</button></div>
            </div>
            <div className="field" style={{ margin: '12px 0' }}><label>Search</label><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, reason, insurance, provider..." /></div>
            {activePatients.length ? activePatients.map(p => (
              <div className="staff-row" key={p.id}>
                <div>
                  <div style={{ fontWeight: 700 }}>{p.firstName} {p.lastName}</div>
                  <div className="sub">{p.reason || 'No reason provided'} · DOB {fmtDate(p.dob)} · {p.insurance?.provider || 'No insurance'}</div>
                </div>
                <select value={p.status} onChange={e => update(p.id, { status: e.target.value })}>{statuses.map(s => <option key={s} value={s}>{s}</option>)}</select>
                <span className={`pill ${p.priority}`}>{p.priority}</span>
                <button className="btn secondary small" onClick={() => openDetail(p.id)}>View details</button>
                <button className="btn secondary small" onClick={() => update(p.id, { status: 'Discharged' })}>Discharge</button>
              </div>
            )) : <p className="muted">No active patients.</p>}
          </div>
        </div>
      )}

      {tab === 'admin' && !isAdmin && <AuthCard authErr={authErr} email={email} password={password} setEmail={setEmail} setPassword={setPassword} signIn={signIn} enterDemo={enterDemo} admin />}
      {tab === 'admin' && isAdmin && (
        <div className="grid" style={{ gap: 16 }}>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))' }}>
            <Stat label="Active patients" value={stats?.active ?? 0} />
            <Stat label="Discharged" value={stats?.discharged ?? 0} />
            <Stat label="Urgent" value={stats?.byPriority?.Urgent ?? 0} />
            <Stat label="Outstanding balance" value={fmtMoney(stats?.outstandingBalance ?? 0)} />
          </div>
          <div className="card panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div><h2 style={{ marginBottom: 4 }}>Admin dashboard</h2><p className="muted" style={{ margin: 0 }}>Demo admin controls, status overview, billing visibility, and patient records.</p></div>
              <div className="toolbar"><button className="btn secondary" onClick={resetDemo}>Reset demo data</button><button className="btn secondary" onClick={() => enterDemo('staff')}>Staff demo</button><button className="btn secondary" onClick={() => enterDemo('admin')}>Admin demo</button></div>
            </div>
            <div className="detail-grid" style={{ marginTop: 16 }}>
              <div className="detail-box"><h3>By status</h3>{statuses.map(s => <div key={s} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid var(--border)' }}><span>{s}</span><strong>{stats?.byStatus?.[s] ?? 0}</strong></div>)}</div>
              <div className="detail-box"><h3>By priority (active)</h3>{priorities.map(p => <div key={p} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid var(--border)' }}><span>{p}</span><strong>{stats?.byPriority?.[p] ?? 0}</strong></div>)}</div>
              <div className="detail-box"><h3>Demo accounts</h3><div className="muted" style={{ fontSize: '.88rem', lineHeight: 1.7 }}>Staff: staff@maryrose.demo / demo1234<br />Admin: admin@maryrose.demo / demo1234</div><p className="muted" style={{ fontSize: '.82rem', marginBottom: 0 }}>Admin can view demographics, history, insurance, and billing/adjustments for all patients.</p></div>
            </div>
          </div>
          <div className="card panel">
            <h2>Patient records & billing</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Patient</th><th>DOB</th><th>Insurance</th><th>Status</th><th>Priority</th><th>Balance</th><th>Updated</th><th></th></tr></thead>
                <tbody>{patients.map(p => (
                  <tr key={p.id}>
                    <td><div style={{ fontWeight: 700 }}>{p.firstName} {p.lastName}</div><div className="sub">{p.reason || '—'}</div></td>
                    <td>{fmtDate(p.dob)}</td>
                    <td><div>{p.insurance?.provider || '—'}</div><div className="sub">{p.insurance?.memberId || ''}</div></td>
                    <td>{p.status}</td>
                    <td><span className={`pill ${p.priority}`}>{p.priority}</span></td>
                    <td style={{ fontWeight: 700 }}>{fmtMoney(p.billing?.balance)}</td>
                    <td>{fmtDateTime(p.updatedAt)}</td>
                    <td><button className="btn secondary small" onClick={() => openDetail(p.id)}>Details</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {selectedId && (
        <PatientDetail
          detail={detail}
          loading={detailLoading}
          onClose={closeDetail}
          canEdit={canStaff}
          statuses={statuses}
          priorities={priorities}
          onUpdate={update}
          ledger={ledger}
          setLedger={setLedger}
          addLedger={addLedger}
          ledgerMsg={ledgerMsg}
          ledgerErr={ledgerErr}
        />
      )}
    </div>
  )
}

function Field({ label, children }) { return <div className="field"><label>{label}</label>{children}</div> }

function AuthCard({ authErr, email, password, setEmail, setPassword, signIn, enterDemo, admin }) {
  return (
    <div className="card panel" style={{ maxWidth: 560, margin: '0 auto' }}>
      <h2>{admin ? 'Admin access' : 'Staff access'}</h2>
      <p className="muted" style={{ marginTop: 0 }}>Sign in or use a demo account. Demo accounts expose full front/admin features.</p>
      <form onSubmit={signIn}>
        <Field label="Email"><input value={email} onChange={e => setEmail(e.target.value)} type="email" required /></Field>
        <Field label="Password"><input value={password} onChange={e => setPassword(e.target.value)} type="password" required /></Field>
        {authErr && <div className="error">{authErr}</div>}
        <button className="btn" type="submit">Sign in</button>
      </form>
      <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        <button className="btn secondary" onClick={() => enterDemo('staff')}>Staff demo</button>
        <button className="btn secondary" onClick={() => enterDemo('admin')}>Admin demo</button>
      </div>
      <p className="muted" style={{ fontSize: '.82rem', marginBottom: 0, marginTop: 12 }}>Demo credentials: staff@maryrose.demo / demo1234 · admin@maryrose.demo / demo1234</p>
    </div>
  )
}

function Stat({ label, value }) {
  return <div className="card stat"><div className="label">{label}</div><div className="value">{value}</div></div>
}

function CodePicker({ label, kind, selected, onChange, compact }) {
  const [q, setQ] = useState('')
  const catalog = CODE_CATALOG[kind] || []
  const ql = q.toLowerCase().trim()
  const matches = ql ? catalog.filter(c => c.code.toLowerCase().includes(ql) || c.description.toLowerCase().includes(ql)).slice(0, 6) : []
  function add(code) {
    if (selected.some(s => s.code === code.code)) return
    onChange([...(selected || []), code])
    setQ('')
  }
  function remove(code) { onChange((selected || []).filter(s => s.code !== code)) }
  return (
    <div className="field" style={{ gap: 8 }}>
      <label>{label}</label>
      <div style={{ position: 'relative' }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder={`Search ${label.toLowerCase()}...`} />
        {ql && matches.length > 0 && (
          <div style={{ position: 'absolute', zIndex: 20, left: 0, right: 0, top: 'calc(100% + 4px)', background: '#fff', border: '1px solid var(--border)', borderRadius: 12, boxShadow: '0 10px 30px rgba(0,0,0,.08)', overflow: 'hidden' }}>
            {matches.map(c => (
              <button type="button" key={c.code} onClick={() => add(c)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 12px', border: 0, background: '#fff', cursor: 'pointer', borderBottom: '1px solid var(--border)' }}>
                <div style={{ fontWeight: 700, fontSize: '.82rem', color: 'var(--primary)' }}>{c.code}</div>
                <div style={{ fontSize: '.8rem', color: 'var(--muted)' }}>{c.description}</div>
              </button>
            ))}
          </div>
        )}
        {ql && matches.length === 0 && <div style={{ position: 'absolute', zIndex: 20, left: 0, right: 0, top: 'calc(100% + 4px)', background: '#fff', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px', fontSize: '.82rem', color: 'var(--muted)' }}>No matching codes.</div>}
      </div>
      <div className="list-chips">
        {(selected || []).length ? selected.map(c => (
          <span key={c.code} className="chip" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
            <span><strong>{c.code}</strong> {compact ? '' : `— ${c.description}`}</span>
            <button type="button" onClick={() => remove(c.code)} style={{ border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--muted)', fontWeight: 700, padding: 0, lineHeight: 1 }}>×</button>
          </span>
        )) : <span className="muted" style={{ fontSize: '.82rem' }}>No codes selected.</span>}
      </div>
    </div>
  )
}

function CodeDisplay({ label, codes }) {
  return (
    <div>
      <div style={{ fontSize: '.74rem', color: 'var(--muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.04em', marginBottom: 6 }}>{label}</div>
      <div className="list-chips">
        {(codes || []).length ? codes.map((c, i) => <span key={i} className="chip"><strong>{c.code}</strong> — {c.description}</span>) : <span className="muted" style={{ fontSize: '.82rem' }}>None recorded.</span>}
      </div>
    </div>
  )
}

function PatientDetail({ detail, loading, onClose, canEdit, statuses, priorities, onUpdate, ledger, setLedger, addLedger, ledgerMsg, ledgerErr }) {
  if (loading || !detail) {
    return <div className="modal-backdrop" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}><div className="modal-body"><p className="muted">Loading patient details…</p></div></div></div>
  }
  const b = detail.billing || {}
  const addr = detail.address || {}
  const ec = detail.emergencyContact || {}
  const ins = detail.insurance || {}
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 style={{ margin: 0 }}>{detail.firstName} {detail.lastName}</h2>
            <div className="sub" style={{ marginTop: 4 }}>Public queue name: {detail.publicName} · ID: {detail.id}</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <span className={`pill ${detail.priority}`}>{detail.priority}</span>
              <span className="pill status">{detail.status}</span>
              <span className="pill status">Balance {fmtMoney(b.balance)}</span>
            </div>
          </div>
          <div className="toolbar">
            {canEdit && <select value={detail.status} onChange={e => onUpdate(detail.id, { status: e.target.value })}>{statuses.map(s => <option key={s} value={s}>{s}</option>)}</select>}
            {canEdit && <select value={detail.priority} onChange={e => onUpdate(detail.id, { priority: e.target.value })}>{priorities.map(p => <option key={p} value={p}>{p}</option>)}</select>}
            <button className="btn secondary" onClick={onClose}>Close</button>
          </div>
        </div>
        <div className="modal-body">
          <div className="detail-grid compact-3">
            <div className="detail-box compact">
              <h3>Demographics</h3>
              <div className="kv compact">
                <div className="k">DOB</div><div className="v">{fmtDate(detail.dob)}</div>
                <div className="k">Sex</div><div className="v">{detail.sex || '—'}</div>
                <div className="k">Phone</div><div className="v">{detail.phone || '—'}</div>
                <div className="k">Email</div><div className="v">{detail.email || '—'}</div>
                <div className="k">Address</div><div className="v">{[addr.line1, addr.line2, [addr.city, addr.state].filter(Boolean).join(', '), addr.zip].filter(Boolean).join(', ') || '—'}</div>
              </div>
            </div>
            <div className="detail-box compact">
              <h3>Emergency contact</h3>
              <div className="kv compact">
                <div className="k">Name</div><div className="v">{ec.name || '—'}</div>
                <div className="k">Relationship</div><div className="v">{ec.relationship || '—'}</div>
                <div className="k">Phone</div><div className="v">{ec.phone || '—'}</div>
              </div>
            </div>
            <div className="detail-box compact">
              <h3>Insurance</h3>
              <div className="kv compact">
                <div className="k">Provider</div><div className="v">{ins.provider || '—'}</div>
                <div className="k">Plan</div><div className="v">{ins.plan || '—'}</div>
                <div className="k">Member ID</div><div className="v">{ins.memberId || '—'}</div>
                <div className="k">Group #</div><div className="v">{ins.groupNumber || '—'}</div>
                <div className="k">Subscriber</div><div className="v">{ins.subscriberName || '—'}</div>
              </div>
            </div>
          </div>

          <div className="detail-grid" style={{ marginTop: 14 }}>
            <div className="detail-box">
              <h3>Clinical summary</h3>
              <div className="kv" style={{ marginBottom: 10 }}>
                <div className="k">Reason</div><div className="v">{detail.reason || '—'}</div>
                <div className="k">Checked in</div><div className="v">{fmtDateTime(detail.createdAt)}</div>
                <div className="k">Updated</div><div className="v">{fmtDateTime(detail.updatedAt)}</div>
              </div>
              <div style={{ marginBottom: 8 }}><div className="k" style={{ fontSize: '.78rem', color: 'var(--muted)', fontWeight: 700, marginBottom: 4 }}>ALLERGIES</div><div className="list-chips">{(detail.allergies || []).length ? detail.allergies.map((a, i) => <span className="chip" key={i}>{a}</span>) : <span className="muted">None recorded</span>}</div></div>
              <div style={{ marginBottom: 8 }}><div className="k" style={{ fontSize: '.78rem', color: 'var(--muted)', fontWeight: 700, marginBottom: 4 }}>CONDITIONS</div><div className="list-chips">{(detail.conditions || []).length ? detail.conditions.map((a, i) => <span className="chip" key={i}>{a}</span>) : <span className="muted">None recorded</span>}</div></div>
              <div><div className="k" style={{ fontSize: '.78rem', color: 'var(--muted)', fontWeight: 700, marginBottom: 4 }}>MEDICATIONS</div><div className="list-chips">{(detail.medications || []).length ? detail.medications.map((a, i) => <span className="chip" key={i}>{a}</span>) : <span className="muted">None recorded</span>}</div></div>
            </div>
            <div className="detail-box">
              <h3>Diagnosis, symptoms & resolution codes</h3>
              {canEdit ? (
                <div style={{ display: 'grid', gap: 12 }}>
                  <CodePicker label="Diagnosis codes" kind="diagnosis" selected={detail.diagnosisCodes || []} onChange={v => onUpdate(detail.id, { diagnosisCodes: v })} compact />
                  <CodePicker label="Symptom codes" kind="symptom" selected={detail.symptomCodes || []} onChange={v => onUpdate(detail.id, { symptomCodes: v })} compact />
                  <CodePicker label="Resolution codes" kind="resolution" selected={detail.resolutionCodes || []} onChange={v => onUpdate(detail.id, { resolutionCodes: v })} compact />
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 12 }}>
                  <CodeDisplay label="Diagnosis codes" codes={detail.diagnosisCodes} />
                  <CodeDisplay label="Symptom codes" codes={detail.symptomCodes} />
                  <CodeDisplay label="Resolution codes" codes={detail.resolutionCodes} />
                </div>
              )}
            </div>
          </div>

          <div className="section-title">History</div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Type</th><th>Summary</th><th>Provider</th></tr></thead>
              <tbody>
                {(detail.history || []).length ? detail.history.slice().reverse().map((h, i) => (
                  <tr key={i}><td>{fmtDateTime(h.date)}</td><td>{h.type || 'note'}</td><td>{h.summary || '—'}</td><td>{h.provider || '—'}</td></tr>
                )) : <tr><td colSpan="4" className="muted">No history recorded.</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="section-title">Billing & adjustments</div>
          <div className="billing-summary">
            <div className="bill-stat"><div className="k">Charges</div><div className="v">{fmtMoney(b.charges)}</div></div>
            <div className="bill-stat"><div className="k">Adjustments</div><div className="v">{fmtMoney(b.adjustments)}</div></div>
            <div className="bill-stat"><div className="k">Payments</div><div className="v">{fmtMoney(b.payments)}</div></div>
            <div className="bill-stat balance"><div className="k">Balance</div><div className="v">{fmtMoney(b.balance)}</div></div>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Type</th><th>Amount</th><th>Reason</th><th>Note</th></tr></thead>
              <tbody>
                {(b.ledger || []).length ? b.ledger.slice().reverse().map((e, i) => (
                  <tr key={i}><td>{fmtDateTime(e.date)}</td><td>{e.type}</td><td style={{ fontWeight: 700 }}>{fmtMoney(e.amount)}</td><td>{e.reason || '—'}</td><td>{e.note || '—'}</td></tr>
                )) : <tr><td colSpan="5" className="muted">No billing entries.</td></tr>}
              </tbody>
            </table>
          </div>
          {canEdit && (
            <form onSubmit={addLedger} style={{ marginTop: 12 }}>
              <div className="ledger-form">
                <Field label="Type"><select value={ledger.type} onChange={e => setLedger({ ...ledger, type: e.target.value })}><option value="charge">Charge</option><option value="adjustment">Adjustment</option><option value="payment">Payment</option><option value="refund">Refund</option></select></Field>
                <Field label="Amount"><input type="number" min="0.01" step="0.01" value={ledger.amount} onChange={e => setLedger({ ...ledger, amount: e.target.value })} required /></Field>
                <Field label="Reason"><input value={ledger.reason} onChange={e => setLedger({ ...ledger, reason: e.target.value })} placeholder="Reason" /></Field>
                <Field label="Note"><input value={ledger.note} onChange={e => setLedger({ ...ledger, note: e.target.value })} placeholder="Optional note" /></Field>
                <button className="btn" type="submit">Add entry</button>
              </div>
              {ledgerErr && <div className="error">{ledgerErr}</div>}
              {ledgerMsg && <div className="success">{ledgerMsg}</div>}
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
