const statuses=['טרם סווג','רלוונטי לאירועים שלנו','לא רלוונטי'];
async function initialize(pool){await pool.query("CREATE TABLE IF NOT EXISTS cloud_meeting_background_notes (id uuid PRIMARY KEY, week_start date NOT NULL, region text NOT NULL, dates jsonb NOT NULL, note text NOT NULL, classification text NOT NULL, related_event_ids jsonb NOT NULL, updated_by text REFERENCES cloud_users(username), updated_at timestamptz NOT NULL DEFAULT now(), revision integer NOT NULL DEFAULT 1)");}
function validDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T12:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s}
function register(app,pool,user){
 app.get('/api/meeting-background',async(req,res)=>{if(!await user(req))return res.sendStatus(401);const {rows}=await pool.query("SELECT id,week_start::text,region,dates,note,classification,related_event_ids,revision,updated_by,updated_at FROM cloud_meeting_background_notes ORDER BY week_start DESC,updated_at DESC");res.json({notes:rows})});
 app.post('/api/meeting-background',async(req,res)=>{const u=await user(req);if(!u)return res.sendStatus(401);if(req.get('origin')!=='https://elia-copilot.onrender.com')return res.sendStatus(403);const {id,week_start,region,dates,note,classification,related_event_ids,revision}=req.body||{};
 if(typeof id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)||!validDate(week_start)||new Date(week_start+'T12:00:00Z').getUTCDay()!==0||!['מרכז העיר','דרום ומזרח העיר','כל העיר'].includes(region)||!Array.isArray(dates)||!dates.length||dates.length>5||dates.some(d=>!validDate(d)||d<week_start||new Date(d+'T12:00:00Z')-new Date(week_start+'T12:00:00Z')>4*86400000)||typeof note!=='string'||!note.trim()||note.length>10000||!statuses.includes(classification)||!Array.isArray(related_event_ids)||related_event_ids.length>100||related_event_ids.some(x=>typeof x!=='string'||x.length>200)||!Number.isInteger(revision)||revision<0)return res.sendStatus(400);
 const values=[id,week_start,region,JSON.stringify([...new Set(dates)].sort()),note.trim(),classification,JSON.stringify([...new Set(related_event_ids)]),u.username];
 const sql=revision===0?"INSERT INTO cloud_meeting_background_notes(id,week_start,region,dates,note,classification,related_event_ids,updated_by) VALUES($1,$2,$3,$4::jsonb,$5,$6,$7::jsonb,$8) ON CONFLICT DO NOTHING RETURNING revision":"UPDATE cloud_meeting_background_notes SET week_start=$2,region=$3,dates=$4::jsonb,note=$5,classification=$6,related_event_ids=$7::jsonb,updated_by=$8,updated_at=now(),revision=revision+1 WHERE id=$1 AND revision=$9 RETURNING revision";
 const merge=req.body.merge_members;
 if(merge!==undefined){
  if(revision===0||!Array.isArray(merge)||merge.length<2||merge.length>100||merge.some(m=>!m||typeof m.id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(m.id)||!Number.isInteger(m.revision)||m.revision<1)||new Set(merge.map(m=>m.id)).size!==merge.length||!merge.some(m=>m.id===id&&m.revision===revision))return res.sendStatus(400);
  const client=await pool.connect();
  try{await client.query('BEGIN');const ids=merge.map(m=>m.id);const locked=(await client.query('SELECT id,revision,week_start::text,region,note,classification,related_event_ids FROM cloud_meeting_background_notes WHERE id=ANY($1::uuid[]) FOR UPDATE',[ids])).rows;
   const key=n=>JSON.stringify([n.week_start,n.region,n.note.trim().replace(/\s+/g,' '),n.classification,[...n.related_event_ids].sort()]);
   if(locked.length!==merge.length||locked.some(n=>!merge.some(m=>m.id===n.id&&m.revision===n.revision)||key(n)!==key(locked[0]))){await client.query('ROLLBACK');return res.status(409).json({error:'revision_conflict'})}
   const result=await client.query(sql,[...values,revision]);if(!result.rows.length){await client.query('ROLLBACK');return res.status(409).json({error:'revision_conflict'})}
   await client.query('DELETE FROM cloud_meeting_background_notes WHERE id=ANY($1::uuid[]) AND id<>$2::uuid',[ids,id]);await client.query('COMMIT');return res.json(result.rows[0]);
  }catch(e){await client.query('ROLLBACK');return res.sendStatus(500)}finally{client.release()}
 }
 const {rows}=await pool.query(sql,revision===0?values:[...values,revision]);if(!rows.length)return res.status(409).json({error:'revision_conflict'});res.json(rows[0]);
 });
}
module.exports={initialize,register};