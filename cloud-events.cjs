const {isDeepStrictEqual:eq}=require('node:util');
const fields={eventTitle:'כותרת',railLine:'פרויקט',segment:'מקטע',city:'עיר',eventStatus:'סטטוס',cancellationComment:'סיבת הביטול',description:'תיאור',workId:'מספר עבודה',requestNumber:'מספר בקשה',planNumber:'מספר תוכנית',noTransitImpact:'השפעה על תח״צ',hasPpt:'מצגת',hasTable:'טבלה מסכמת',hasSigns:'שלטים',hasWord:'Word',hasEmail:'מייל'};
const scheduleKeys=['workType','selectedDates','dateFrom','dateTo','timeFrom','timeTo','dailyHours'];
const locationKeys=['locationType','street','fromStreet','toStreet','crossStreets','bothDirections','direction'];
const blockList=e=>Array.isArray(e.blockages)&&e.blockages.length?e.blockages:[e];
const pick=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x[k]??null]));
const short=v=>v==null?'—':typeof v==='boolean'?(v?'כן':'לא'):String(v).slice(0,500);
function schedule(e){return blockList(e).map(b=>pick(b,scheduleKeys))}
function scheduleText(e){return schedule(e).map((b,i)=>'חסימה '+(i+1)+': '+[b.workType,(b.selectedDates?.length?b.selectedDates.join(', '):[b.dateFrom,b.dateTo].filter(Boolean).join(' – ')),[b.timeFrom,b.timeTo].filter(Boolean).join('–'),Object.entries(b.dailyHours||{}).map(([d,h])=>d+' '+h.timeFrom+'–'+h.timeTo).join(', ')].filter(Boolean).join(' · ')).join('\n').slice(0,2500)}
function eventChanges(old,next){
 const changes=[];const add=(label,before,after)=>changes.push({label,...(before!==undefined?{before}:{}),...(after!==undefined?{after}:{})});
 for(const [k,label] of Object.entries(fields)){if(!eq(old[k]??null,next[k]??null)){const format=k==='noTransitImpact'?v=>v===true?'לא':'כן':short;add(label,format(old[k]),format(next[k]))}}
 if(!eq(schedule(old),schedule(next)))add('תאריכים ושעות',scheduleText(old),scheduleText(next));
 const locationText=e=>blockList(e).map((b,i)=>'חסימה '+(i+1)+': '+[b.locationType,b.street,b.fromStreet?'מ'+b.fromStreet:'',b.toStreet?'עד '+b.toStreet:'',...(b.crossStreets||[]),b.bothDirections?'שני הכיוונים':b.direction].filter(Boolean).join(' · ')).join('\n').slice(0,2500);
 if(!eq(blockList(old).map(b=>pick(b,locationKeys)),blockList(next).map(b=>pick(b,locationKeys))))add('מיקום / פרטי חסימות',locationText(old),locationText(next));
 for(const [key,label] of [['sitePolygon','מצולעי חסימה'],['forbiddenMovements','תנועות אסורות'],['shapeMovements','מסלולים חוצים'],['routeDeviations','הסטות ותחנות חלופיות'],['affectedRouteAnalysis','זיהוי קווים בחסימות']])if(!eq(blockList(old).map(b=>b[key]??null),blockList(next).map(b=>b[key]??null)))add(label);
 if(!eq(old.eventImpactAnalysis??null,next.eventImpactAnalysis??null))add('זיהוי קווים באירוע');
 const exclusions=e=>[...new Set((Array.isArray(e.presentationExcludedRouteIds)?e.presentationExcludedRouteIds:[]).map(String))].sort();
 if(!eq(exclusions(old),exclusions(next)))add('מזהי קווים שהוסרו מהמצגת',exclusions(old).join(', ')||'אין',exclusions(next).join(', ')||'אין');
 const log=e=>Array.isArray(e.distributionHistory)?e.distributionHistory:[];
 const ids=new Set(log(old).map(x=>x?.id));
 for(const x of log(next))if(x&& !ids.has(x.id))add(({initial:'הפצה ראשונית',update:'הפצת עדכון',cancel:'הפצת ביטול'}[x.kind]||'תיעוד הפצה'),undefined,short(x.subject));
 if(!eq(log(old).filter(x=>log(next).some(y=>y?.id===x?.id)),log(next).filter(x=>ids.has(x?.id)))||log(old).some(x=>!log(next).some(y=>y?.id===x?.id)))add('תיקון היסטוריית הפצה');
 const ignored=new Set(['id','createdAt','updatedAt','blockages',...Object.keys(fields),...scheduleKeys,...locationKeys,'eventImpactAnalysis','presentationExcludedRouteIds','distributionHistory','sitePolygon','forbiddenMovements','shapeMovements','routeDeviations','affectedRouteAnalysis']);
 for(const key of new Set([...Object.keys(old),...Object.keys(next)]))if(!ignored.has(key)&&!eq(old[key]??null,next[key]??null)){add('פרטי אירוע נוספים');break}
 return changes;
}
function auditRows(previous,events){
 const before=new Map(previous.map(e=>[e.id,e])),after=new Map(events.map(e=>[e.id,e])),rows=[];
 for(const e of events){const old=before.get(e.id),changes=old?eventChanges(old,e):[];if(!old||changes.length)rows.push({event_id:e.id,event_title:e.eventTitle,segment:e.segment||'',action:old?'updated':'created',changes})}
 for(const e of previous)if(!after.has(e.id))rows.push({event_id:e.id,event_title:e.eventTitle,segment:e.segment||'',action:'deleted',changes:[]});
 return rows;
}
async function initialize(pool){
 await pool.query("CREATE TABLE IF NOT EXISTS cloud_event_state (id integer PRIMARY KEY CHECK(id=1), revision bigint NOT NULL DEFAULT 0, events jsonb NOT NULL DEFAULT '[]', updated_by text REFERENCES cloud_users(username), updated_at timestamptz NOT NULL DEFAULT now()); INSERT INTO cloud_event_state(id) VALUES(1) ON CONFLICT DO NOTHING; CREATE TABLE IF NOT EXISTS cloud_event_audit (id bigserial PRIMARY KEY,event_id text NOT NULL,event_title text NOT NULL,segment text NOT NULL DEFAULT '',actor text NOT NULL,action text NOT NULL,changes jsonb NOT NULL DEFAULT '[]',recorded_at timestamptz NOT NULL DEFAULT now()); CREATE INDEX IF NOT EXISTS cloud_event_audit_event_id_idx ON cloud_event_audit(event_id,id DESC);");
}
function register(app,pool,user){
 app.get('/api/events',async(req,res)=>{
  if(!await user(req))return res.sendStatus(401);
  const {rows}=await pool.query('SELECT revision::text,events FROM cloud_event_state WHERE id=1');
  res.json(rows[0]);
 });
 app.get('/api/event-log',async(req,res)=>{if(!await user(req))return res.sendStatus(401);const id=req.query.event;if(id!==undefined&&(typeof id!=='string'||id.length>300||!id))return res.sendStatus(400);const before=req.query.before;if(before!==undefined&&(typeof before!=='string'||!/^\d{1,18}$/.test(before)))return res.sendStatus(400);const {rows}=await pool.query('SELECT id::text,event_id,event_title,segment,actor,action,changes,recorded_at FROM cloud_event_audit WHERE ($1::text IS NULL OR event_id=$1) AND ($2::bigint IS NULL OR id<$2) ORDER BY id DESC LIMIT 101',[id||null,before||null]);const creation=id?(await pool.query("SELECT actor,recorded_at FROM cloud_event_audit WHERE event_id=$1 AND action='created' ORDER BY id ASC LIMIT 1",[id])).rows[0]||null:null;res.json({entries:rows.slice(0,100),next:rows.length>100?rows[99].id:null,creation})});
 app.put('/api/events',async(req,res)=>{
  const u=await user(req);if(!u)return res.sendStatus(401);
  if(req.get('origin')!==(process.env.APP_ORIGIN||process.env.RENDER_EXTERNAL_URL||'https://elia-copilot.onrender.com'))return res.sendStatus(403);
  const {revision,events}=req.body||{};
  if(typeof revision!=='string'||!/^\d{1,18}$/.test(revision)||!Array.isArray(events)||events.length>20000||events.some(e=>!e||typeof e.id!=='string'||!e.id||typeof e.eventTitle!=='string')||new Set(events.map(e=>e.id)).size!==events.length)return res.sendStatus(400);
  const client=await pool.connect();try{await client.query('BEGIN');
  const prior=(await client.query('SELECT revision::text,events FROM cloud_event_state WHERE id=1 FOR UPDATE')).rows[0];
  if(!prior||prior.revision!==revision){await client.query('ROLLBACK');return res.status(409).json({error:'revision_conflict'})}
  const previousById=new Map(prior.events.map(e=>[e.id,e]));for(const e of events){const old=previousById.get(e.id);if(e.eventStatus==='בוטל'&&(old?.eventStatus!=='בוטל'||e.cancellationComment!==old?.cancellationComment)){if(typeof e.cancellationComment!=='string'||!e.cancellationComment.trim()||e.cancellationComment.length>2000){await client.query('ROLLBACK');return res.status(400).json({error:'cancellation_reason_required'})}e.cancellationComment=e.cancellationComment.trim();e.cancelledAt=old?.eventStatus==='בוטל'&&old.cancelledAt?old.cancelledAt:new Date().toISOString();}}
  const audit=auditRows(prior.events,events);
  const {rows}=await client.query('UPDATE cloud_event_state SET events=$1::jsonb,revision=revision+1,updated_by=$2,updated_at=now() WHERE id=1 AND revision=$3 RETURNING revision::text',[JSON.stringify(events),u.username,revision]);
  if(!rows.length){await client.query('ROLLBACK');return res.status(409).json({error:'revision_conflict'})}
  await require('./cloud-requests.cjs').syncImportedEvents(client,events);
  if(audit.length)await client.query('INSERT INTO cloud_event_audit(event_id,event_title,segment,actor,action,changes) SELECT event_id,event_title,segment,$2,action,changes FROM jsonb_to_recordset($1::jsonb) AS a(event_id text,event_title text,segment text,action text,changes jsonb)',[JSON.stringify(audit),u.username]);
  await client.query('COMMIT');res.json(rows[0]);
  }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
 });
}
module.exports={initialize,register};
