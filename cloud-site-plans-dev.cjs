const express=require('express');
exports.initialize=pool=>pool.query(`CREATE TABLE IF NOT EXISTS dev_site_plans(id uuid PRIMARY KEY, section text NOT NULL, week_start date NOT NULL, filename text NOT NULL, contents bytea NOT NULL, submitted_by text NOT NULL, submitted_at timestamptz DEFAULT now())`);
exports.register=(app,pool,user)=>{
const crypto=require('node:crypto');
const admin=async(req,res,next)=>{const u=await user(req);if(!u||!['admin','user'].includes(u.role))return res.sendStatus(403);next()};
app.get('/api/dev/site-plans',admin,async(req,res)=>res.json((await pool.query('SELECT id,section,week_start::text,filename,submitted_by,submitted_at FROM dev_site_plans ORDER BY submitted_at DESC LIMIT 500')).rows));
app.get('/api/dev/site-plans/:id/file',admin,async(req,res)=>{if(!/^[a-f0-9-]{36}$/.test(req.params.id))return res.sendStatus(400);const row=(await pool.query('SELECT filename,contents FROM dev_site_plans WHERE id=$1',[req.params.id])).rows[0];if(!row)return res.sendStatus(404);res.attachment(row.filename).type('application/octet-stream').send(row.contents)});
app.post('/api/dev/site-plans',express.raw({type:'application/octet-stream',limit:'5mb'}),async(req,res)=>{
const u=await user(req);if(!u)return res.sendStatus(401);
const sections=[...new Set(String(req.query.section||'').toUpperCase().split(',').map(s=>s.trim()).filter(Boolean))],section=sections.join(', '),week=String(req.query.week||''),filename=String(req.query.filename||'');
if(!sections.length||sections.length>50||!sections.every(s=>/^[A-Z0-9][A-Z0-9._ -]{0,39}$/.test(s))||!/^\d{4}-\d{2}-\d{2}$/.test(week)||!Number.isFinite(Date.parse(week))||new Date(week).toISOString().slice(0,10)!==week||filename.length>200||!/^([^/\\\x00-\x1f]+)\.xlsx?$/i.test(filename)||!Buffer.isBuffer(req.body))return res.status(400).send('Invalid submission');
const b=req.body;const magic=b.subarray(0,8).toString('hex');if(!(/\.xlsx$/i.test(filename)?magic.startsWith('504b0304'):magic==='d0cf11e0a1b11ae1'))return res.status(400).send('Invalid Excel signature');
const id=crypto.randomUUID();await pool.query('INSERT INTO dev_site_plans(id,section,week_start,filename,contents,submitted_by) VALUES($1,$2,$3,$4,$5,$6)',[id,section,week,filename,b,u.username]);res.status(201).json({id});
});
app.get(['/dev/site-plans','/dev/site-plans/inbox'],async(req,res)=>{if(!await user(req))return res.sendStatus(401);res.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline' 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'");res.sendFile(require('node:path').join(__dirname,req.path.endsWith('/inbox')?'dev-site-plans-inbox.html':'dev-site-plans.html'))});
};