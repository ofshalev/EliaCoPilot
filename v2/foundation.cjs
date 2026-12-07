const fs=require('node:fs/promises');
const path=require('node:path');
async function initialize(pool){
 if(process.env.APP_ENV!=='development')throw Error('v2 initialization is DEV-only');
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(220261207)');
  const db=await client.query('SELECT current_database() AS name');
  if(db.rows[0]?.name!=='elia_copilot_dev')throw Error('v2 requires isolated DEV database');
  await client.query(await fs.readFile(path.join(__dirname,'schema-v1.sql'),'utf8'));
  await client.query('COMMIT');
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}
 finally{client.release()}
}
function splitIntervals(windows){
 const parsed=windows.map(w=>{
  const start=Date.parse(w.startsAt),end=Date.parse(w.endsAt);
  if(typeof w.closureId!=='string'||!w.closureId||!Number.isFinite(start)||!Number.isFinite(end)||end<=start||
   !/(?:Z|[+-]\d\d:\d\d)$/i.test(w.startsAt)||!/(?:Z|[+-]\d\d:\d\d)$/i.test(w.endsAt))throw Error('Invalid closure window');
  return {start,end,id:w.closureId};
 });
 const boundaries=[...new Set(parsed.flatMap(w=>[w.start,w.end]))].sort((a,b)=>a-b);
 const result=[];
 for(let i=0;i<boundaries.length-1;i++){
  const start=boundaries[i],end=boundaries[i+1];
  const closureIds=[...new Set(parsed.filter(w=>w.start<=start&&w.end>=end).map(w=>w.id))].sort();
  if(!closureIds.length)continue;
  const previous=result.at(-1);
  if(previous&&previous.endsAt===new Date(start).toISOString()&&JSON.stringify(previous.closureIds)===JSON.stringify(closureIds))previous.endsAt=new Date(end).toISOString();
  else result.push({startsAt:new Date(start).toISOString(),endsAt:new Date(end).toISOString(),closureIds});
 }
 return result;
}
function register(app,pool,user){
 require('./events.cjs').register(app,pool,user);
 require('./closures.cjs').register(app,pool,user,splitIntervals);
 app.get('/api/v2/status',async(req,res)=>{
  const u=await user(req);if(!u||u.role!=='admin')return res.sendStatus(403);
  const result=await pool.query("SELECT version,applied_at FROM elia_v2.schema_migrations ORDER BY version");
  res.json({environment:'development',schema:'elia_v2',migrations:result.rows});
 });
}
module.exports={initialize,splitIntervals,register};
