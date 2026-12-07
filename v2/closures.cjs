const path=require('node:path');
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
function validLocal(x){
 if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(x))return false;
 const ms=Date.parse(x+'Z');return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,16)===x;
}
function validate(b){
 if(!b||typeof b.title!=='string'||!b.title.trim()||b.title.trim().length>400||!Array.isArray(b.windows)||!b.windows.length||b.windows.length>31)return null;
 if(b.windows.some(w=>!w||!uuid(w.occurrenceId)||!validLocal(w.start)||!validLocal(w.end)||w.start>=w.end))return null;
 if(new Set(b.windows.map(w=>w.occurrenceId)).size!==b.windows.length)return null;
 return {title:b.title.trim(),direction:typeof b.direction==='string'?b.direction.trim().slice(0,160):'',windows:b.windows};
}
async function rebuild(c,eventId,occurrenceId,splitIntervals){
 const {rows}=await c.query('SELECT closure_id,starts_at,ends_at FROM elia_v2.closure_windows WHERE event_id=$1 AND occurrence_id=$2',[eventId,occurrenceId]);
 const desired=splitIntervals(rows.map(w=>({closureId:w.closure_id,startsAt:new Date(w.starts_at).toISOString(),endsAt:new Date(w.ends_at).toISOString()})));
 const old=(await c.query('SELECT i.id,i.starts_at,i.ends_at,ARRAY(SELECT ic.closure_id::text FROM elia_v2.interval_closures ic WHERE ic.interval_id=i.id ORDER BY ic.closure_id::text) AS ids FROM elia_v2.intervals i WHERE i.event_id=$1 AND i.occurrence_id=$2',[eventId,occurrenceId])).rows;
 const key=(a,b,ids)=>JSON.stringify([new Date(a).toISOString(),new Date(b).toISOString(),[...ids].sort()]);
 const existing=new Map(old.map(i=>[key(i.starts_at,i.ends_at,i.ids),i.id]));
 const wanted=new Set(desired.map(i=>key(i.startsAt,i.endsAt,i.closureIds)));
 for(const [k,id] of existing)if(!wanted.has(k)){
  await c.query('DELETE FROM elia_v2.interval_closures WHERE interval_id=$1',[id]);
  await c.query('DELETE FROM elia_v2.intervals WHERE id=$1',[id]);
 }
 for(const i of desired)if(!existing.has(key(i.startsAt,i.endsAt,i.closureIds))){
  const {rows:[row]}=await c.query('INSERT INTO elia_v2.intervals(event_id,occurrence_id,starts_at,ends_at) VALUES($1,$2,$3,$4) RETURNING id',[eventId,occurrenceId,i.startsAt,i.endsAt]);
  await c.query('INSERT INTO elia_v2.interval_closures(event_id,interval_id,closure_id) SELECT $1,$2,x FROM unnest($3::uuid[]) x',[eventId,row.id,i.closureIds]);
 }
}
function register(app,pool,user,splitIntervals){
 app.get('/dev/closures-v2',async(req,res)=>{
  if(!await user(req))return res.redirect('/');
  res.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
  res.sendFile(path.join(__dirname,'closures.html'));
 });
 app.get('/api/v2/events/:id/closures',async(req,res)=>{
  if(!await user(req))return res.sendStatus(401);
  const id=req.params.id;if(!uuid(id))return res.sendStatus(400);
  const c=await pool.connect();try{
   await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   const {rows:[event]}=await c.query('SELECT id,title,section,city,revision FROM elia_v2.events WHERE id=$1',[id]);
   if(!event){await c.query('ROLLBACK');return res.sendStatus(404)}
   const occurrences=(await c.query("SELECT id,status,starts_at,ends_at,to_char(starts_at AT TIME ZONE 'Asia/Jerusalem','YYYY-MM-DD\"T\"HH24:MI') AS local_start,to_char(ends_at AT TIME ZONE 'Asia/Jerusalem','YYYY-MM-DD\"T\"HH24:MI') AS local_end FROM elia_v2.occurrences WHERE event_id=$1 ORDER BY starts_at",[id])).rows;
   const closures=(await c.query('SELECT id,title,direction FROM elia_v2.closures WHERE event_id=$1 ORDER BY title,id',[id])).rows;
   const windows=(await c.query('SELECT occurrence_id,closure_id,starts_at,ends_at FROM elia_v2.closure_windows WHERE event_id=$1 ORDER BY starts_at',[id])).rows;
   const intervals=(await c.query('SELECT i.id,i.occurrence_id,i.starts_at,i.ends_at,ARRAY(SELECT ic.closure_id::text FROM elia_v2.interval_closures ic WHERE ic.interval_id=i.id ORDER BY ic.closure_id::text) AS closure_ids FROM elia_v2.intervals i WHERE i.event_id=$1 ORDER BY i.starts_at',[id])).rows;
   await c.query('COMMIT');res.json({event,occurrences,closures,windows,intervals});
  }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
 });
 app.post('/api/v2/events/:id/closures',async(req,res)=>{
  if(!await user(req))return res.sendStatus(401);
  const id=req.params.id,b=validate(req.body);if(!uuid(id)||!b)return res.status(400).json({error:'יש להזין שם חסימה ומועדים תקינים'});
  const c=await pool.connect();try{
   await c.query('BEGIN');
   const e=(await c.query('SELECT id FROM elia_v2.events WHERE id=$1 FOR UPDATE',[id])).rows[0];
   if(!e){await c.query('ROLLBACK');return res.sendStatus(404)}
   if((await c.query('SELECT 1 FROM elia_v2.publications WHERE event_id=$1 LIMIT 1',[id])).rowCount){await c.query('ROLLBACK');return res.status(409).json({error:'נדרש תהליך שינוי אירוע שפורסם'})}
   const validated=[];
   for(const w of b.windows){
    const {rows:[x]}=await c.query("SELECT o.id,($3::timestamp AT TIME ZONE 'Asia/Jerusalem') AS a,($4::timestamp AT TIME ZONE 'Asia/Jerusalem') AS b FROM elia_v2.occurrences o WHERE o.event_id=$1 AND o.id=$2 AND o.status='planned' AND ($3::timestamp AT TIME ZONE 'Asia/Jerusalem')>=o.starts_at AND ($4::timestamp AT TIME ZONE 'Asia/Jerusalem')<=o.ends_at AND ($4::timestamp AT TIME ZONE 'Asia/Jerusalem')>($3::timestamp AT TIME ZONE 'Asia/Jerusalem') AND (($3::timestamp AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem')=$3::timestamp AND (($4::timestamp AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem')=$4::timestamp",[id,w.occurrenceId,w.start,w.end]);
    if(!x){await c.query('ROLLBACK');return res.status(400).json({error:'שעות החסימה חייבות להיות בתוך מועד עבודה פעיל'})}validated.push(x);
   }
   const {rows:[closure]}=await c.query("INSERT INTO elia_v2.closures(event_id,title,direction) VALUES($1,$2,NULLIF($3,'')) RETURNING id",[id,b.title,b.direction]);
   for(const w of validated){
    await c.query('INSERT INTO elia_v2.closure_windows(event_id,occurrence_id,closure_id,starts_at,ends_at) VALUES($1,$2,$3,$4,$5)',[id,w.id,closure.id,w.a,w.b]);
    await rebuild(c,id,w.id,splitIntervals);
   }
   await c.query('UPDATE elia_v2.events SET revision=revision+1,updated_at=now() WHERE id=$1',[id]);
   await c.query('COMMIT');res.status(201).json({id:closure.id});
  }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
 });
}
module.exports={register,validate,rebuild};
