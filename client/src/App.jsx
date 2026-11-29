import { useEffect, useState } from 'react'

const empty = { firstName:'', lastName:'', reason:'', priority:'Standard' }

export default function App() {
  const [tab, setTab] = useState('queue')
  const [queue, setQueue] = useState([])
  const [patients, setPatients] = useState([])
  const [statuses, setStatuses] = useState([])
  const [form, setForm] = useState(empty)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    try {
      const [q, p] = await Promise.all([fetch('/api/queue').then(r=>r.json()), fetch('/api/patients').then(r=>r.json())])
      setQueue(q.patients||[]); setPatients(p.patients||[]); setStatuses(p.statuses||q.statuses||[])
    } finally { setLoading(false) }
  }
  useEffect(()=>{ load(); const t=setInterval(load, 10000); return ()=>clearInterval(t) },[])

  async function submit(e){
    e.preventDefault(); setErr('')
    const r = await fetch('/api/patients', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(form)})
    if (!r.ok) { const d=await r.json().catch(()=>({})); setErr(d.error||'Could not add patient'); return }
    setForm(empty); setTab('staff'); await load()
  }
  async function update(id, patch){
    await fetch(`/api/patients/${id}`, {method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify(patch)})
    await load()
  }

  return (
    <div className="wrap">
      <div className="card header">
        <div className="brand">
          <h1>MaryRose Medical Center</h1>
          <p>Clinical intake, triage, and patient-facing queue</p>
        </div>
        <div className="tabs">
          <button className={`tab ${tab==='queue'?'active':''}`} onClick={()=>setTab('queue')}>Patient queue</button>
          <button className={`tab ${tab==='staff'?'active':''}`} onClick={()=>setTab('staff')}>Staff intake & triage</button>
        </div>
      </div>

      {tab==='queue' ? (
        <div className="card queue">
          <h2>Current queue</h2>
          <p className="muted" style={{marginTop:0}}>For privacy, the public queue displays first name and last initial only.</p>
          {loading ? <p className="muted">Loading queue…</p> : queue.length ? queue.map(p => (
            <div className="row" key={p.id}>
              <div>
                <div className="name">{p.name}</div>
                <div className="sub">Checked in {new Date(p.createdAt).toLocaleTimeString([], {hour:'numeric', minute:'2-digit'})}</div>
              </div>
              <span className={`pill ${p.priority}`}>{p.priority}</span>
              <span className="pill status">{p.status}</span>
            </div>
          )) : <p className="muted">No patients currently waiting.</p>}
        </div>
      ) : (
        <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(320px,1fr))'}}>
          <div className="card panel">
            <h2>New intake</h2>
            <form onSubmit={submit}>
              <div className="field"><label>First name</label><input value={form.firstName} onChange={e=>setForm({...form,firstName:e.target.value})} required /></div>
              <div className="field"><label>Last name</label><input value={form.lastName} onChange={e=>setForm({...form,lastName:e.target.value})} required /></div>
              <div className="field"><label>Reason for visit</label><textarea rows="3" value={form.reason} onChange={e=>setForm({...form,reason:e.target.value})} /></div>
              <div className="field"><label>Priority</label><select value={form.priority} onChange={e=>setForm({...form,priority:e.target.value})}><option>Routine</option><option>Standard</option><option>Urgent</option></select></div>
              {err && <div className="error">{err}</div>}
              <button className="btn" type="submit">Add to queue</button>
            </form>
          </div>
          <div className="card panel">
            <h2>Triage board</h2>
            <p className="muted" style={{marginTop:0}}>Staff view shows full names. Update status as patients move through care.</p>
            {patients.filter(p=>p.status!=='Discharged').map(p => (
              <div className="staff-row" key={p.id}>
                <div>
                  <div style={{fontWeight:700}}>{p.firstName} {p.lastName}</div>
                  <div className="sub">{p.reason || 'No reason provided'}</div>
                </div>
                <select value={p.status} onChange={e=>update(p.id,{status:e.target.value})}>{statuses.map(s=><option key={s} value={s}>{s}</option>)}</select>
                <span className={`pill ${p.priority}`}>{p.priority}</span>
                <button className="btn secondary" onClick={()=>update(p.id,{status:'Discharged'})}>Discharge</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
