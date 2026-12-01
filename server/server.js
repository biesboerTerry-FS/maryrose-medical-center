import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

const app = express();
app.use(cors());
app.use(express.json());

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27018/maryrose';
const STATUSES = ['Checked in','Waiting','Triaged','In room','Discharged'];
const PRIORITIES = ['Routine','Standard','Urgent'];
const PRIORITY_RANK = { Urgent: 0, Standard: 1, Routine: 2 };
const STATUS_RANK = { 'Checked in': 0, Waiting: 1, Triaged: 2, 'In room': 3, Discharged: 4 };
function queueSort(a,b){ return (PRIORITY_RANK[a.priority]??9)-(PRIORITY_RANK[b.priority]??9) || new Date(a.createdAt)-new Date(b.createdAt) || (STATUS_RANK[a.status]??9)-(STATUS_RANK[b.status]??9); }
function normalizeCodes(arr){ return Array.isArray(arr) ? arr.filter(x=>x && (x.code||x.description)).map(x=>({ code:String(x.code||'').trim(), description:String(x.description||'').trim() })).slice(0,20) : []; }

const adjustmentSchema = new mongoose.Schema({
  date: { type: Date, default: Date.now },
  type: { type: String, enum: ['adjustment','payment','charge','refund'], default: 'adjustment' },
  amount: { type: Number, default: 0 },
  reason: { type: String, default: '' },
  note: { type: String, default: '' },
}, { _id: false });

const historySchema = new mongoose.Schema({
  date: { type: Date, default: Date.now },
  type: { type: String, default: 'note' },
  summary: { type: String, default: '' },
  provider: { type: String, default: '' },
}, { _id: false });

const codeSchema = new mongoose.Schema({
  code: { type: String, default: '' },
  description: { type: String, default: '' },
}, { _id: false });

const patientSchema = new mongoose.Schema({
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, required: true, trim: true },
  dob: { type: String, default: '' },
  sex: { type: String, default: '' },
  phone: { type: String, default: '' },
  email: { type: String, default: '' },
  address: { line1: String, line2: String, city: String, state: String, zip: String },
  emergencyContact: { name: String, relationship: String, phone: String },
  insurance: { provider: String, memberId: String, groupNumber: String, plan: String, subscriberName: String },
  allergies: [{ type: String }],
  conditions: [{ type: String }],
  medications: [{ type: String }],
  history: [historySchema],
  diagnosisCodes: [codeSchema],
  symptomCodes: [codeSchema],
  resolutionCodes: [codeSchema],
  reason: { type: String, default: '' },
  priority: { type: String, enum: PRIORITIES, default: 'Standard' },
  status: { type: String, enum: STATUSES, default: 'Checked in' },
  billing: {
    charges: { type: Number, default: 0 },
    adjustments: { type: Number, default: 0 },
    payments: { type: Number, default: 0 },
    balance: { type: Number, default: 0 },
    ledger: [adjustmentSchema],
  },
}, { timestamps: true });

const Patient = mongoose.model('Patient', patientSchema);

function calcBalance(billing={}) {
  const charges = Number(billing.charges||0);
  const adjustments = Number(billing.adjustments||0);
  const payments = Number(billing.payments||0);
  return Number((charges - adjustments - payments).toFixed(2));
}
function publicName(p){ return `${p.firstName} ${String(p.lastName||'').charAt(0).toUpperCase()}.`; }
function publicPatient(p){ return { id:String(p._id), name: publicName(p), status:p.status, priority:p.priority, createdAt:p.createdAt }; }
function staffPatient(p){ const o=p.toObject({virtuals:false}); return { ...o, id:String(o._id), publicName: publicName(o) }; }

async function seedIfEmpty() {
  const count = await Patient.countDocuments();
  if (count > 0) return;
  const seed = [
    { firstName:'Ava', lastName:'Thompson', dob:'1988-04-12', sex:'Female', phone:'619-555-0101', email:'ava.t@example.com', address:{line1:'1455 Kettner Blvd',city:'San Diego',state:'CA',zip:'92101'}, emergencyContact:{name:'Mark Thompson',relationship:'Spouse',phone:'619-555-0199'}, insurance:{provider:'Blue Shield',memberId:'BS-88421',groupNumber:'G-221',plan:'PPO Gold',subscriberName:'Ava Thompson'}, allergies:['Penicillin'], conditions:['Hypertension'], medications:['Lisinopril 10mg'], history:[{type:'visit',summary:'Annual physical',provider:'Dr. Rose'}], diagnosisCodes:[{code:'I20.9',description:'Angina pectoris, unspecified'}], symptomCodes:[{code:'R07.9',description:'Chest pain, unspecified'}], resolutionCodes:[], reason:'Chest pain', priority:'Urgent', status:'Triaged', billing:{charges:450, adjustments:50, payments:100, balance:300, ledger:[{type:'charge',amount:450,reason:'ER evaluation'},{type:'adjustment',amount:50,reason:'Insurance contractual adjustment'},{type:'payment',amount:100,reason:'Copay'}]} },
    { firstName:'Jordan', lastName:'Lee', dob:'1995-09-03', sex:'Male', phone:'619-555-0102', email:'jordan.l@example.com', address:{line1:'2100 Market St',city:'San Diego',state:'CA',zip:'92102'}, emergencyContact:{name:'Sam Lee',relationship:'Sibling',phone:'619-555-0188'}, insurance:{provider:'Kaiser',memberId:'KP-55210',groupNumber:'K-100',plan:'HMO',subscriberName:'Jordan Lee'}, allergies:['None known'], conditions:['Asthma'], medications:['Albuterol inhaler'], history:[{type:'visit',summary:'Flu vaccination',provider:'Nurse Kim'}], diagnosisCodes:[{code:'J11.1',description:'Influenza with other respiratory manifestations'}], symptomCodes:[{code:'R50.9',description:'Fever, unspecified'},{code:'R05.9',description:'Cough, unspecified'}], resolutionCodes:[], reason:'Flu symptoms', priority:'Standard', status:'Waiting', billing:{charges:180, adjustments:20, payments:0, balance:160, ledger:[{type:'charge',amount:180,reason:'Urgent care visit'},{type:'adjustment',amount:20,reason:'Prompt pay discount'}]} },
    { firstName:'Maya', lastName:'Patel', dob:'2001-01-22', sex:'Female', phone:'619-555-0103', email:'maya.p@example.com', address:{line1:'800 Broadway',city:'San Diego',state:'CA',zip:'92101'}, emergencyContact:{name:'Rina Patel',relationship:'Mother',phone:'619-555-0177'}, insurance:{provider:'Aetna',memberId:'AE-99310',groupNumber:'A-778',plan:'PPO',subscriberName:'Maya Patel'}, allergies:['Latex'], conditions:[], medications:[], history:[{type:'visit',summary:'Sports injury consult',provider:'Dr. Chen'}], diagnosisCodes:[{code:'S93.401A',description:'Sprain of unspecified ligament of right ankle, initial encounter'}], symptomCodes:[{code:'M25.571',description:'Pain in right ankle and joints of right foot'}], resolutionCodes:[], reason:'Ankle sprain', priority:'Standard', status:'Checked in', billing:{charges:220, adjustments:0, payments:50, balance:170, ledger:[{type:'charge',amount:220,reason:'X-ray and exam'},{type:'payment',amount:50,reason:'Copay'}]} },
    { firstName:'Chris', lastName:'Nguyen', dob:'1982-11-30', sex:'Male', phone:'619-555-0104', email:'chris.n@example.com', address:{line1:'1550 Front St',city:'San Diego',state:'CA',zip:'92101'}, emergencyContact:{name:'Linh Nguyen',relationship:'Spouse',phone:'619-555-0166'}, insurance:{provider:'UnitedHealthcare',memberId:'UH-44120',groupNumber:'U-540',plan:'EPO',subscriberName:'Chris Nguyen'}, allergies:['Sulfa drugs'], conditions:['Migraines'], medications:['Sumatriptan'], history:[{type:'visit',summary:'Neurology follow-up',provider:'Dr. Patel'}], diagnosisCodes:[{code:'G43.909',description:'Migraine, unspecified, not intractable, without status migrainosus'}], symptomCodes:[{code:'R51.9',description:'Headache, unspecified'}], resolutionCodes:[], reason:'Migraine', priority:'Urgent', status:'Waiting', billing:{charges:300, adjustments:30, payments:0, balance:270, ledger:[{type:'charge',amount:300,reason:'Neurology consult'},{type:'adjustment',amount:30,reason:'Contractual adjustment'}]} },
  ];
  await Patient.insertMany(seed);
}

app.get('/api/health', (_req,res)=>res.json({ok:true, clinic:'MaryRose Medical Center', db: mongoose.connection.readyState===1 ? 'connected' : 'disconnected'}));
app.get('/api/queue', async (_req,res)=>{ const pts = await Patient.find({ status: { $ne:'Discharged' } }); pts.sort(queueSort); res.json({ clinic:'MaryRose Medical Center', statuses:STATUSES, patients: pts.map(publicPatient) }); });
app.get('/api/stats', async (_req,res)=>{
  const all = await Patient.find();
  const active = all.filter(p=>p.status!=='Discharged');
  const byStatus = Object.fromEntries(STATUSES.map(s=>[s, all.filter(p=>p.status===s).length]));
  const byPriority = Object.fromEntries(PRIORITIES.map(p=>[p, active.filter(x=>x.priority===p).length]));
  const balances = all.map(p=>Number(p.billing?.balance||0));
  const outstanding = Number(balances.reduce((a,b)=>a+b,0).toFixed(2));
  res.json({ total: all.length, active: active.length, discharged: all.length-active.length, byStatus, byPriority, avgWaitMinutes: 18, outstandingBalance: outstanding });
});
app.get('/api/patients', async (req,res)=>{
  const q = String(req.query.q||'').toLowerCase().trim();
  const status = String(req.query.status||'').trim();
  const filter = {};
  if (status && STATUSES.includes(status)) filter.status = status;
  let pts = await Patient.find(filter).sort({ createdAt: -1 });
  if (q) pts = pts.filter(p => JSON.stringify(p.toObject()).toLowerCase().includes(q));
  res.json({ clinic:'MaryRose Medical Center', statuses:STATUSES, priorities:PRIORITIES, patients: pts.map(staffPatient) });
});
app.get('/api/patients/:id', async (req,res)=>{
  const p = await Patient.findById(req.params.id);
  if (!p) return res.status(404).json({error:'Not found'});
  res.json(staffPatient(p));
});
app.post('/api/patients', async (req,res)=>{
  const b=req.body||{};
  const firstName=String(b.firstName||'').trim(); const lastName=String(b.lastName||'').trim();
  if(!firstName||!lastName) return res.status(400).json({error:'firstName and lastName required'});
  const billing = b.billing || {};
  const ledger = Array.isArray(billing.ledger) ? billing.ledger : [];
  const p = await Patient.create({
    firstName, lastName,
    dob:String(b.dob||''), sex:String(b.sex||''), phone:String(b.phone||''), email:String(b.email||''),
    address: b.address||{}, emergencyContact: b.emergencyContact||{}, insurance: b.insurance||{},
    allergies: Array.isArray(b.allergies)?b.allergies:[], conditions: Array.isArray(b.conditions)?b.conditions:[], medications: Array.isArray(b.medications)?b.medications:[],
    history: Array.isArray(b.history)?b.history:[],
    diagnosisCodes: normalizeCodes(b.diagnosisCodes), symptomCodes: normalizeCodes(b.symptomCodes), resolutionCodes: normalizeCodes(b.resolutionCodes),
    reason:String(b.reason||''), priority: PRIORITIES.includes(b.priority)?b.priority:'Standard', status: STATUSES.includes(b.status)?b.status:'Checked in',
    billing: { charges:Number(billing.charges||0), adjustments:Number(billing.adjustments||0), payments:Number(billing.payments||0), balance:calcBalance(billing), ledger }
  });
  res.status(201).json(staffPatient(p));
});
app.patch('/api/patients/:id', async (req,res)=>{
  const p = await Patient.findById(req.params.id);
  if (!p) return res.status(404).json({error:'Not found'});
  const b=req.body||{};
  ['firstName','lastName','dob','sex','phone','email','reason'].forEach(k=>{ if(b[k]!==undefined) p[k]=String(b[k]); });
  if(b.address) p.address = { ...p.address?.toObject?.()||p.address, ...b.address };
  if(b.emergencyContact) p.emergencyContact = { ...p.emergencyContact?.toObject?.()||p.emergencyContact, ...b.emergencyContact };
  if(b.insurance) p.insurance = { ...p.insurance?.toObject?.()||p.insurance, ...b.insurance };
  ['allergies','conditions','medications','history'].forEach(k=>{ if(Array.isArray(b[k])) p[k]=b[k]; });
  if(Array.isArray(b.diagnosisCodes)) p.diagnosisCodes = normalizeCodes(b.diagnosisCodes);
  if(Array.isArray(b.symptomCodes)) p.symptomCodes = normalizeCodes(b.symptomCodes);
  if(Array.isArray(b.resolutionCodes)) p.resolutionCodes = normalizeCodes(b.resolutionCodes);
  if(b.status && STATUSES.includes(b.status)) p.status=b.status;
  if(b.priority && PRIORITIES.includes(b.priority)) p.priority=b.priority;
  if(b.billing) {
    const nextBilling = { ...p.billing.toObject(), ...b.billing };
    if (Array.isArray(b.billing.ledger)) nextBilling.ledger = b.billing.ledger;
    nextBilling.balance = calcBalance(nextBilling);
    p.billing = nextBilling;
  }
  p.updatedAt = new Date();
  await p.save();
  res.json(staffPatient(p));
});
app.post('/api/patients/:id/billing/ledger', async (req,res)=>{
  const p = await Patient.findById(req.params.id);
  if (!p) return res.status(404).json({error:'Not found'});
  const b=req.body||{};
  const entry = { date: b.date ? new Date(b.date) : new Date(), type: ['adjustment','payment','charge','refund'].includes(b.type)?b.type:'adjustment', amount: Number(b.amount||0), reason: String(b.reason||''), note: String(b.note||'') };
  p.billing.ledger.push(entry);
  if (entry.type==='charge') p.billing.charges = Number(p.billing.charges||0) + entry.amount;
  if (entry.type==='adjustment') p.billing.adjustments = Number(p.billing.adjustments||0) + entry.amount;
  if (entry.type==='payment' || entry.type==='refund') p.billing.payments = Number(p.billing.payments||0) + entry.amount;
  p.billing.balance = calcBalance(p.billing);
  p.updatedAt = new Date();
  await p.save();
  res.json(staffPatient(p));
});
app.post('/api/demo/reset', async (_req,res)=>{ await Patient.deleteMany({}); await seedIfEmpty(); res.json({ok:true}); });

const port = process.env.PORT || 4020;
mongoose.connect(MONGODB_URI).then(async ()=>{ await seedIfEmpty(); app.listen(port, ()=>console.log(`MaryRose server http://localhost:${port}`)); }).catch(err=>{ console.error('Mongo connection failed', err); process.exit(1); });
