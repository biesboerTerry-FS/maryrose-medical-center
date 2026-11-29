import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

const STATUSES = ['Checked in','Waiting','Triaged','In room','Discharged'];
const seed = [
  { firstName:'Ava', lastName:'Thompson', reason:'Chest pain', priority:'Urgent', status:'Triaged' },
  { firstName:'Jordan', lastName:'Lee', reason:'Flu symptoms', priority:'Standard', status:'Waiting' },
  { firstName:'Maya', lastName:'Patel', reason:'Ankle sprain', priority:'Standard', status:'Checked in' },
  { firstName:'Chris', lastName:'Nguyen', reason:'Migraine', priority:'Urgent', status:'Waiting' },
  { firstName:'Sofia', lastName:'Ramirez', reason:'Follow-up', priority:'Routine', status:'In room' },
];
let nextId = 1001;
const patients = seed.map((p,i)=>({ id: String(nextId++), ...p, createdAt: new Date(Date.now()-(seed.length-i)*600000).toISOString(), updatedAt: new Date().toISOString() }));

function publicName(p){ return `${p.firstName} ${String(p.lastName||'').charAt(0).toUpperCase()}.`; }
function publicPatient(p){ return { id:p.id, name: publicName(p), status:p.status, priority:p.priority, createdAt:p.createdAt }; }

app.get('/api/health', (_req,res)=>res.json({ok:true, clinic:'MaryRose Medical Center'}));
app.get('/api/queue', (_req,res)=>{ res.json({ clinic:'MaryRose Medical Center', statuses:STATUSES, patients: patients.filter(p=>p.status!=='Discharged').map(publicPatient) }); });
app.get('/api/patients', (_req,res)=>{ res.json({ clinic:'MaryRose Medical Center', statuses:STATUSES, patients }); });
app.post('/api/patients', (req,res)=>{
  const b=req.body||{};
  const firstName=String(b.firstName||'').trim(); const lastName=String(b.lastName||'').trim();
  if(!firstName||!lastName) return res.status(400).json({error:'firstName and lastName required'});
  const p={ id:String(nextId++), firstName, lastName: lastName.slice(0,60), reason:String(b.reason||'').slice(0,200), priority:['Routine','Standard','Urgent'].includes(b.priority)?b.priority:'Standard', status:'Checked in', createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
  patients.unshift(p); res.status(201).json(p);
});
app.patch('/api/patients/:id', (req,res)=>{
  const p=patients.find(x=>x.id===req.params.id); if(!p) return res.status(404).json({error:'Not found'});
  const b=req.body||{};
  if(b.status && STATUSES.includes(b.status)) p.status=b.status;
  if(b.priority && ['Routine','Standard','Urgent'].includes(b.priority)) p.priority=b.priority;
  if(b.reason!==undefined) p.reason=String(b.reason).slice(0,200);
  p.updatedAt=new Date().toISOString(); res.json(p);
});

const port = process.env.PORT || 4020;
app.listen(port, ()=>console.log(`MaryRose server http://localhost:${port}`));
