'use strict';
const crypto=require('node:crypto');
const projects=new Set(['purple','brown','green','all']);
const types=new Set(['ביטול','עדכון','הודעה']);
const operators=['אגד','דן','מטרופולין','סופרבוס','קווים','אלקטרה אפיקים','יונייטד טורס','אפיקים','נתיב אקספרס','דן בדרום','דן באר שבע','תנופה','בית שמש אקספרס','דרך אגד','מועצה אזורית גולן','ש.א.מ','נסיעות ותיירות','עירוני בית שמש'];
const validId=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
function register(app,pool,user){
 let ready=null;
 function ensure(){if(!ready)ready=pool.query("CREATE TABLE IF NOT EXISTS operator_notices (id uuid PRIMARY KEY,project text NOT NULL,kind text NOT NULL,title text NOT NULL,body text NOT NULL,operators jsonb NOT NULL,created_by text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),published_at timestamptz,withdrawn_at timestamptz);").catch(e=>{ready=null;throw e});return ready}
 async function admin(req,res,next){const u=await user(req);if(!u)return res.sendStatus(401);if(u.role!=='admin')return res.sendStatus(403);req.noticeUser=u;await ensure();next()}
 app.get('/api/operator-notices',admin,async(req,res)=>{const {rows}=await pool.query('SELECT id,project,kind,title,body,operators,created_at,published_at,withdrawn_at FROM operator_notices ORDER BY created_at DESC LIMIT 200');res.json({notices:rows,operators})});
 app.post('/api/operator-notices',admin,async(req,res)=>{
 const {project,kind,title,body,operators:targets,authorized}=req.body||{};
 if(!projects.has(project)||!types.has(kind)||typeof title!=='string'||!title.trim()||title.length>250||typeof body!=='string'||body.length>4000||!Array.isArray(targets)||targets.length>operators.length||!targets.every(t=>operators.includes(t))||new Set(targets).size!==targets.length||authorized!==true)return res.sendStatus(400);
 const id=crypto.randomUUID();await pool.query('INSERT INTO operator_notices(id,project,kind,title,body,operators,created_by,published_at) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,now())',[id,project,kind,title.trim(),body.trim(),JSON.stringify(targets),req.noticeUser.username]);res.json({id});
 });
 app.post('/api/operator-notices/:id/withdraw',admin,async(req,res)=>{if(!validId(req.params.id))return res.sendStatus(400);const r=await pool.query('UPDATE operator_notices SET withdrawn_at=now() WHERE id=$1 AND published_at IS NOT NULL AND withdrawn_at IS NULL',[req.params.id]);if(!r.rowCount)return res.sendStatus(404);res.json({ok:true})});
 app.get('/api/operators/notices',async(req,res)=>{await ensure();const {rows}=await pool.query('SELECT id,project,kind,title,body,operators,published_at FROM operator_notices WHERE published_at IS NOT NULL AND withdrawn_at IS NULL ORDER BY published_at DESC LIMIT 100');res.set('X-Robots-Tag','noindex, nofollow');res.json({notices:rows})});
}
module.exports={register};
