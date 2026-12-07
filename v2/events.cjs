const path=require('node:path');
const clean=(x,max=160)=>typeof x==='string'?x.trim().slice(0,max):'';
const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const validTime=x=>typeof x==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x);
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
function validate(body){
 const b=body||{},project=clean(b.project),section=clean(b.section),city=clean(b.city),title=clean(b.title,400);
 if(!project||!section||!city||!title||!['yes','no','unknown'].includes(b.transitImpact)||!Array.isArray(b.dates)||!b.dates.length||b.dates.length>31||!b.dates.every(validDate)||!validTime(b.start)||!validTime(b.end)||b.start===b.end)return null;
 return {project,section,city,title,transitImpact:b.transitImpact,plan:clean(b.plan),request:clean(b.request),dates:[...new Set(b.dates)].sort(),start:b.start,end:b.end};
}
function register(app,pool,user){
 app.get('/dev/events-v2',async(req,res)=>{
  if(!await user(req))return res.redirect('/');
  res.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
  res.sendFile(path.join(__dirname,'events.html'));
 });
 app.get('/api/v2/events',async(req,res)=>{
  if(!await user(req))return res.sendStatus(401);
  const {from,to}=req.query;if(!validDate(from)||!validDate(to)||from>to||Date.parse(to)-Date.parse(from)>31*86400000)return res.sendStatus(400);
  const q=await pool.query("SELECT e.id,e.project,e.section,e.city,e.title,e.plan_number,e.request_number,e.kind,e.transit_impact,e.revision, (SELECT count(*)::int FROM elia_v2.closures c WHERE c.event_id=e.id) AS closure_count, (SELECT count(*)::int FROM elia_v2.intervals i JOIN elia_v2.analyses a ON a.id=i.analysis_id WHERE i.event_id=e.id AND a.status='ready' AND EXISTS(SELECT 1 FROM elia_v2.occurrences o WHERE o.id=i.occurrence_id AND o.status<>'cancelled')) AS ready_count, (SELECT count(*)::int FROM elia_v2.intervals i WHERE i.event_id=e.id AND EXISTS(SELECT 1 FROM elia_v2.occurrences o WHERE o.id=i.occurrence_id AND o.status<>'cancelled')) AS interval_count, (SELECT jsonb_agg(jsonb_build_object('id',o.id,'startsAt',o.starts_at,'endsAt',o.ends_at,'status',o.status,'reason',o.cancellation_reason) ORDER BY o.starts_at) FROM elia_v2.occurrences o WHERE o.event_id=e.id AND (o.starts_at AT TIME ZONE 'Asia/Jerusalem')::date BETWEEN $1::date AND $2::date) AS occurrences FROM elia_v2.events e WHERE EXISTS(SELECT 1 FROM elia_v2.occurrences o WHERE o.event_id=e.id AND (o.starts_at AT TIME ZONE 'Asia/Jerusalem')::date BETWEEN $1::date AND $2::date) ORDER BY e.project,e.section,e.title,e.id LIMIT 101",[from,to]);
  res.json({events:q.rows.slice(0,100),truncated:q.rows.length>100});
 });
 app.post('/api/v2/events',async(req,res)=>{
  const u=await user(req);if(!u)return res.sendStatus(401);
  const b=validate(req.body);if(!b)return res.status(400).json({error:'פרטי האירוע או המועדים אינם תקינים'});
  const c=await pool.connect();try{
   await c.query('BEGIN');
   const {rows:[e]}=await c.query("INSERT INTO elia_v2.events(project,section,city,title,plan_number,request_number,kind,transit_impact) VALUES($1,$2,$3,$4,NULLIF($5,''),NULLIF($6,''),'temporary',$7) RETURNING id",[b.project,b.section,b.city,b.title,b.plan,b.request,b.transitImpact]);
   await c.query("INSERT INTO elia_v2.occurrences(event_id,starts_at,ends_at) SELECT $1,(d::date+$3::time) AT TIME ZONE 'Asia/Jerusalem', (d::date+CASE WHEN $4::time<$3::time THEN 1 ELSE 0 END+$4::time) AT TIME ZONE 'Asia/Jerusalem' FROM unnest($2::text[]) d",[e.id,b.dates,b.start,b.end]);
   await c.query('COMMIT');res.status(201).json({id:e.id});
  }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
 });
 app.post('/api/v2/occurrences/:id/cancel',async(req,res)=>{
  if(!await user(req))return res.sendStatus(401);
  const id=req.params.id,reason=clean(req.body?.reason,500);if(!uuid(id)||!reason)return res.sendStatus(400);
  const c=await pool.connect();try{
   await c.query('BEGIN');
   const {rows:[o]}=await c.query("SELECT o.event_id,o.status FROM elia_v2.occurrences o JOIN elia_v2.events e ON e.id=o.event_id WHERE o.id=$1 FOR UPDATE OF e,o",[id]);
   if(!o||o.status!=='planned'){await c.query('ROLLBACK');return res.sendStatus(409)}
   const p=await c.query('SELECT 1 FROM elia_v2.publications WHERE event_id=$1 LIMIT 1',[o.event_id]);
   if(p.rowCount){await c.query('ROLLBACK');return res.status(409).json({error:'אירוע פורסם; נדרש תהליך עדכון פרסום'})}
   await c.query("UPDATE elia_v2.occurrences SET status='cancelled',cancellation_reason=$2 WHERE id=$1",[id,reason]);
   await c.query('UPDATE elia_v2.events SET revision=revision+1,updated_at=now() WHERE id=$1',[o.event_id]);
   await c.query('COMMIT');res.json({ok:true});
  }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
 });
}
module.exports={register,validate};
