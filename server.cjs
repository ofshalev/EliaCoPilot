const express = require('express');
const { Pool } = require('pg');
const crypto = require('node:crypto');
const auth = require('./cloud-auth.cjs');
const cloudContacts=require('./cloud-contacts.cjs');
const cloudEvents=require('./cloud-events.cjs');
const cloudTasks=require('./cloud-tasks.cjs');
const cloudRequests=require('./cloud-requests.cjs');
const path=require('node:path');
const app = express();
app.disable('x-powered-by');
// Retired public operators portal; preserve internal publishing and other portals.
app.use((req,res,next)=>{if(/^\/(?:operators(?:\.html)?(?:\/|$)|api\/operators(?:\/|$))/i.test(req.path)){res.set('Cache-Control','no-store');res.set('X-Robots-Tag','noindex, nofollow');return res.status(410).type('text/plain').send('פורטל מפעילי התחבורה הציבורית אינו פעיל עוד.');}next();});
// Retire the public site-manager (section-manager) portal and its upload/data APIs.
app.use((req,res,next)=>{
 if(!/^\/(?:sitemanagers(?:-today)?(?:\.html)?(?:\/|$)|api\/sitemanagers(?:\/|$))/i.test(req.path))return next();
 res.set('Cache-Control','no-store').set('X-Robots-Tag','noindex, nofollow').status(410).type('text/plain').send('פורטל מנהלי המקטעים אינו פעיל עוד.');
});
const pool = new Pool({connectionString:process.env.DATABASE_URL,max:3,connectionTimeoutMillis:3000,query_timeout:30000});
pool.on('error',()=>console.error('Database pool error'));
app.use((req,res,next)=>{res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');res.set('X-Frame-Options','DENY');res.set('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");next();});
app.use((req,res,next)=>['/api/presentation/pdf','/api/presentation/native','/api/presentation/html-pdf'].includes(req.path)?next():express.json({limit:req.path==='/clients/branded-pdf'?'40mb':'8mb'})(req,res,next));
app.use(express.urlencoded({extended:false,limit:'8kb'}));
const origin='https://elia-copilot.onrender.com';
app.use((req,res,next)=>{if(req.method==='POST' && req.get('origin')!==origin)return res.sendStatus(403);next();});
const page=(body)=>'<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Tachatz Copilot</title><style>body{font-family:Arial;background:#eef2f6;display:grid;place-items:center;min-height:95vh}main{background:white;padding:32px;border-radius:16px;width:min(340px,80vw);box-shadow:0 4px 24px #0001}input,button{box-sizing:border-box;width:100%;padding:12px;margin:8px 0;border:1px solid #ccd4df;border-radius:8px;font:inherit}button{background:#234b73;color:white;cursor:pointer}h1{direction:ltr;text-align:center}</style><main><h1>Tachatz Copilot</h1>'+body+'</main></html>';
const login=(error='')=>page('<h2>כניסה למערכת</h2>'+error+'<form method="post" action="/login"><label>שם משתמש<input name="username" autocomplete="username" required maxlength="32" dir="ltr"></label><label>סיסמה<input type="password" name="password" autocomplete="current-password" required maxlength="128" dir="ltr"></label><button>כניסה</button></form>');
const token=req=>(req.headers.cookie||'').match(/(?:^|;\s*)elia_session=([a-f0-9]{64})(?:;|$)/)?.[1];
async function user(req){const t=token(req);if(!t)return null;return (await pool.query('SELECT u.username,u.role FROM cloud_sessions s JOIN cloud_users u USING(username) WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active',[auth.digest(t)])).rows[0];}

// Retire the public clients portal; keep staff-only export helpers available.
app.use(async (req,res,next)=>{
 if(!/^\/clients(?:\/|$)/i.test(req.path))return next();
 const closed=()=>res.set('Cache-Control','no-store').set('X-Robots-Tag','noindex, nofollow').status(410).type('text/plain').send('פורטל הלקוחות אינו פעיל עוד. עדכונים מופצים באמצעות הדוא״ל.');
 if(/^\/clients\/?$/i.test(req.path)||/^\/clients\/(?:login|logout)\/?$/i.test(req.path))return closed();
 try{if(await user(req))return next();return closed();}catch(e){return next(e);}
});

let pdfBusy=false;
app.post('/api/presentation/pdf',express.json({limit:'40mb'}),async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 if(req.get('origin')!==origin)return res.sendStatus(403);
 if(pdfBusy)return res.status(429).json({error:'PDF export busy'});
 const pages=req.body?.pages;
 if(!Array.isArray(pages)||!pages.length||pages.length>80)return res.sendStatus(400);
 const validField=f=>f&&typeof f.text==='string'&&f.text.length<=12000&&['x','y','w','h','size','leading'].every(k=>typeof f[k]==='number'&&Number.isFinite(f[k]))&&f.x>=-0.1&&f.x<=1&&f.y>=-0.1&&f.y<=1&&f.w>0&&f.w<=1.2&&f.h>0&&f.h<=1.2&&f.size>0&&f.size<=150&&f.leading>=0.5&&f.leading<=4&&/^rgba?\([\d.,\s]+\)$/.test(f.color)&&['rtl','ltr'].includes(f.direction)&&['left','center','right'].includes(f.align);
 const validTable=t=>t&&['x','y','w','h'].every(k=>typeof t[k]==='number'&&Number.isFinite(t[k])&&t[k]>=0&&t[k]<=1)&&t.w>0&&t.h>0&&t.x+t.w<=1.01&&t.y+t.h<=1.01&&Array.isArray(t.rows)&&t.rows.length>=1&&t.rows.length<=9&&t.rows.every(row=>Array.isArray(row)&&row.length===6&&row.every(v=>typeof v==='string'&&v.length<=2000));
 if(!pages.every(p=>p&&typeof p.image==='string'&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(p.image)&&Array.isArray(p.fields)&&p.fields.length<=100&&p.fields.every(validField)&&(p.table===undefined||validTable(p.table))))return res.sendStatus(400);
 const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const tableHtml=t=>!t?'':'<table dir="rtl" style="position:absolute;left:'+t.x*100+'%;top:'+t.y*100+'%;width:'+t.w*100+'%;height:'+t.h*100+'%;table-layout:fixed;border-collapse:collapse;font-size:13pt"><colgroup>'+[10,24,16,16,10,24].map(w=>'<col style="width:'+w+'%">').join('')+'</colgroup><thead><tr>'+t.rows[0].map((v,j)=>'<th style="background:'+ (j<2?'#a52b36':j>=4?'#247a51':'#355368')+';color:white;border:1px solid white;text-align:center">'+escape(v)+'</th>').join('')+'</tr></thead><tbody>'+t.rows.slice(1).map(row=>'<tr>'+row.map((v,j)=>'<td dir="'+(j===0||j===4?'ltr':'rtl')+'" style="background:'+(j<2?'#fae8e8':j>=4?'#e5f2e9':'#edf1f4')+';color:#192f4b;border:1px solid white;text-align:center;overflow-wrap:anywhere">'+escape(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 const html='<!doctype html><html lang="he"><meta charset="utf-8"><style>@page{size:13.333333in 7.5in;margin:0}*{box-sizing:border-box}body{margin:0;background:white;font-family:Arial,"Noto Sans Hebrew",sans-serif}.slide{width:13.333333in;height:7.5in;position:relative;overflow:hidden;break-after:page}.slide:last-child{break-after:auto}.bg{position:absolute;inset:0;width:100%;height:100%}.txt{position:absolute;white-space:pre-wrap;overflow-wrap:break-word;unicode-bidi:plaintext}</style><body>'+pages.map(p=>'<section class="slide"><img class="bg" src="'+p.image+'">'+p.fields.map(f=>'<div class="txt" dir="'+f.direction+'" style="left:'+f.x*100+'%;top:'+f.y*100+'%;width:'+Math.min(1-f.x,f.w+0.012)*100+'%;min-height:'+f.h*100+'%;font-size:'+f.size+'pt;color:'+f.color+';font-weight:'+(f.bold?'700':'400')+';text-align:'+f.align+';line-height:'+f.leading+'">'+escape(f.text)+'</div>').join('')+tableHtml(p.table)+'</section>').join('')+'</body></html>';
 let browser;pdfBusy=true;
 try{
  const chromium=require('@sparticuz/chromium'),puppeteer=require('puppeteer-core');
  browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true,timeout:30000});
  const page=await browser.newPage();
  await page.setRequestInterception(true);
  page.on('request',r=>{if(r.url().startsWith('data:')||r.url()==='about:blank')r.continue();else r.abort()});
  await page.setContent(html,{waitUntil:'load',timeout:30000});
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))});
  const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true,timeout:30000});
  res.set('Content-Disposition','attachment; filename="Tachatz_Copilot_Presentation.pdf"');res.type('application/pdf').send(Buffer.from(pdf));
 }catch(e){console.error('Presentation PDF failed',e.message);res.status(500).json({error:'PDF generation failed'})}
 finally{if(browser)await browser.close().catch(()=>{});pdfBusy=false}
});



app.post('/api/presentation/html-pdf',(req,res,next)=>{const referer=String(req.get('referer')||'');if(referer.startsWith(origin+'/event-distribution.html'))return res.status(503).json({error:'Bulk server PDF rendering is disabled; refresh the distribution tab to use local ZIP packaging.'});console.log('HTML PDF upload started',req.get('content-length')||'stream',req.get('content-encoding')||'identity');next()},express.json({limit:'100mb'}),async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 if(req.get('origin')!==origin)return res.sendStatus(403);
 if(pdfBusy||nativeBusy)return res.status(429).json({error:'export busy'});
 const pages=req.body?.pages,verified=req.body?.verified===true;
 if(!Array.isArray(pages)||!pages.length||pages.length>80||!pages.every(p=>p&&typeof p.html==='string'&&p.html.length<=24000000&&Number.isFinite(p.width)&&Number.isFinite(p.height)&&p.width>=100&&p.width<=5000&&p.height>=100&&p.height<=5000))return res.sendStatus(400);
 let browser;pdfBusy=true;
 try{
  console.log('HTML PDF render started',pages.length);
  const chromium=require('@sparticuz/chromium'),puppeteer=require('puppeteer-core');
  browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true,timeout:30000,protocolTimeout:45000});
  const page=await browser.newPage();await page.setJavaScriptEnabled(false);await page.setRequestInterception(true);
  page.on('request',r=>{if(r.url().startsWith('data:image/')||r.url()==='about:blank')r.continue().catch(()=>{});else r.abort().catch(()=>{})});
  const html='<!doctype html><html lang="he"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; font-src data:; base-uri \'none\'; form-action \'none\'"><style>@page{size:13.333333in 7.5in;margin:0}body{margin:0;font-family:Arial,sans-serif}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}.print-page{position:relative;width:1280px;height:720px;overflow:hidden;break-after:page}.print-page:last-child{break-after:auto}.scale-slide{position:absolute;left:0;top:0;transform-origin:top left}</style></head><body>'+pages.map(p=>'<section class="print-page"><div class="scale-slide" style="width:'+p.width+'px;height:'+p.height+'px;transform:scale('+1280/p.width+','+720/p.height+')">'+p.html+'</div></section>').join('')+'</body></html>';
  await page.setContent(html,{waitUntil:'domcontentloaded',timeout:20000});
  console.log('HTML PDF document loaded');
  const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true,timeout:30000});
  if(verified){
   if(pdf.length>5000000)return res.status(422).json({error:'PDF exceeds 5 MB: '+(pdf.length/1000000).toFixed(2)+' MB'});
   const fs=require('node:fs/promises'),os=require('node:os'),run=require('node:util').promisify(require('node:child_process').execFile);let tmp;
   try{tmp=await fs.mkdtemp(path.join(os.tmpdir(),'elia-verify-'));const file=path.join(tmp,'test.pdf');await fs.writeFile(file,pdf);const result=await run('pdftotext',['-layout','-enc','UTF-8',file,'-'],{timeout:15000,maxBuffer:8*1024*1024});const extracted=result.stdout.split('\f');const norm=v=>String(v).normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'');const rev=v=>Array.from(v).reverse().join('');let count=0;for(let i=0;i<pages.length;i++){const actual=norm(extracted[i]||'');const expected=Array.isArray(pages[i].expected)?pages[i].expected:[];for(const field of expected){if(typeof field!=='string')continue;const tokens=field.match(/[\p{L}\p{N}]+/gu)||[];for(const token of tokens){if(token.length<2)continue;count++;if(!actual.includes(token)&&!actual.includes(rev(token)))return res.status(422).json({error:'Text verification failed on page '+(i+1)+': '+token});}}}if(!count)return res.status(422).json({error:'No text verification targets'});}finally{if(tmp)await fs.rm(tmp,{recursive:true,force:true}).catch(()=>{})}
  }
  console.log('HTML PDF ready',pdf.length);res.type('application/pdf').send(Buffer.from(pdf));
 }catch(e){console.error('HTML presentation PDF failed',e.message);if(!res.headersSent)res.sendStatus(500)}
 finally{if(browser)await browser.close().catch(()=>{});pdfBusy=false}
});

app.get('/api/presentation/backgrounds/:project/:slide',async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 const {project,slide}=req.params;if(!['purple','brown','green'].includes(project)||!['1','2','3','4','5'].includes(slide))return res.sendStatus(400);
 res.set('Cache-Control','private, max-age=86400');res.type('image/png').sendFile(path.join(__dirname,'template-artwork',project,slide+'.png'));
});
let nativeBusy=false;
app.post('/api/presentation/native',express.json({limit:'40mb'}),async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 if(nativeBusy||pdfBusy)return res.status(429).json({error:'export busy'});
 const d=req.body;
 const str=(v,n=4000)=>typeof v==='string'&&v.length<=n;
 const image=v=>str(v,8000000)&&/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v);
 if(!d||!['purple','brown','green'].includes(d.project)||!['pptx','pdf'].includes(d.format)||!['month','title','details','days','dates','hours'].every(k=>str(d[k]))||!Array.isArray(d.closures)||!Array.isArray(d.routes)||d.closures.length+d.routes.length>60||!d.closures.every(c=>c&&image(c.image)&&str(c.description)&&str(c.routes))||!d.routes.every(r=>r&&image(r.image)&&str(r.title)&&str(r.description)&&(r.instructions===undefined||str(r.instructions,4000))&&(r.period===undefined||str(r.period,2000))&&Array.isArray(r.rows)&&r.rows.length<=100&&r.rows.every(row=>Array.isArray(row)&&row.length===4&&row.every(v=>str(v,500)))))return res.sendStatus(400);
 if(d.summaryGroups!==undefined&&(!Array.isArray(d.summaryGroups)||d.summaryGroups.length>120||!d.summaryGroups.every(g=>g&&str(g.label,2000)&&Array.isArray(g.rows)&&g.rows.length<=2000&&g.rows.every(row=>Array.isArray(row)&&row.length===4&&row.every(v=>str(v,500))))))return res.sendStatus(400);
 const fs=require('node:fs/promises'),os=require('node:os'),{execFile}=require('node:child_process'),{promisify}=require('node:util'),run=promisify(execFile);
 let tmp;nativeBusy=true;
 try{
  tmp=await fs.mkdtemp(path.join(os.tmpdir(),'elia-native-'));
  const input=path.join(tmp,'data.json'),ppt=path.join(tmp,'presentation.pptx');
  await fs.writeFile(input,JSON.stringify(d));
  await run('python',[path.join(__dirname,'native-presentation.py'),input,ppt],{timeout:60000,maxBuffer:1024*1024});
  const file=path.join(tmp,'presentation.'+d.format);
  if(d.format==='pdf'){
   const compact=d.compact===true;
   const settings=(quality,resolution)=>'pdf:impress_pdf_Export:'+JSON.stringify({UseLosslessCompression:{type:'boolean',value:'false'},Quality:{type:'long',value:String(quality)},ReduceImageResolution:{type:'boolean',value:'true'},MaxImageResolution:{type:'long',value:String(resolution)}});
   for(const [quality,resolution] of (compact?[[80,150],[65,96],[50,75]]:[[null,null]])){
    await fs.rm(file,{force:true});
    await run('libreoffice',['-env:UserInstallation=file://'+path.join(tmp,'profile'),'--headless','--convert-to',compact?settings(quality,resolution):'pdf','--outdir',tmp,ppt],{timeout:90000,maxBuffer:1024*1024});
    if(!compact||(await fs.stat(file)).size<=5000000)break;
   }
   if(compact){
    if((await fs.stat(file)).size>5000000)return res.status(422).json({error:'PDF exceeds 5 MB after compression'});
    const extracted=await run('pdftotext',['-enc','UTF-8',file,'-'],{timeout:15000,maxBuffer:8*1024*1024});
    if(!/[\u0590-\u05ff]/.test(extracted.stdout))return res.status(422).json({error:'PDF Hebrew text could not be extracted'});
   }
  }
  const bytes=await fs.readFile(file);
  res.set('Content-Disposition','attachment; filename="Tachatz_Copilot_Presentation.'+d.format+'"');
  res.type(d.format==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.presentationml.presentation').send(bytes);
 }catch(e){console.error('Native presentation failed',e.stderr||e.message);res.status(500).json({error:'Native presentation generation failed'})}
 finally{if(tmp)await fs.rm(tmp,{recursive:true,force:true}).catch(()=>{});nativeBusy=false}
});

app.post('/api/presentation/arial-pptx',express.raw({type:'application/vnd.openxmlformats-officedocument.presentationml.presentation',limit:'60mb'}),async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 if(!Buffer.isBuffer(req.body)||!req.body.length)return res.sendStatus(400);
 const fs=require('node:fs/promises'),os=require('node:os'),{execFile}=require('node:child_process'),run=require('node:util').promisify(execFile);let tmp;
 try{tmp=await fs.mkdtemp(path.join(os.tmpdir(),'elia-font-'));const input=path.join(tmp,'in.pptx'),output=path.join(tmp,'out.pptx');await fs.writeFile(input,req.body);await run('python',[path.join(__dirname,'arial-pptx.py'),input,output],{timeout:30000});res.type('application/vnd.openxmlformats-officedocument.presentationml.presentation').send(await fs.readFile(output));}catch(e){console.error('PPTX font normalization failed',e.message);res.sendStatus(500)}finally{if(tmp)await fs.rm(tmp,{recursive:true,force:true}).catch(()=>{})}
});
app.get(['/sitemanagers','/sitemanagers/today'],(req,res)=>{res.set('X-Robots-Tag','noindex, nofollow');res.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline' 'self' https://unpkg.com/leaflet@1.9.4/dist/leaflet.js https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js; worker-src blob: https://cdnjs.cloudflare.com; style-src 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/dist/leaflet.css; img-src 'self' data: blob: https://tile.openstreetmap.org https://unpkg.com/leaflet@1.9.4/dist/images/; connect-src 'self' https://cdnjs.cloudflare.com; frame-src https://www.openstreetmap.org; frame-ancestors 'none'; base-uri 'none'");res.sendFile(path.join(__dirname,'sitemanagers-today.html'));});

app.get('/health',(req,res)=>res.json({status:'ok'}));
app.get('/ready',async(req,res)=>{try{await pool.query('SELECT 1');res.json({status:'ready'});}catch{res.status(503).json({status:'not_ready'});}});
app.get('/',async(req,res)=>{if(await user(req))return res.redirect('/events.html');return res.send(login());});
app.get('/account',async(req,res)=>{const u=await user(req);if(!u)return res.send(login());res.send(page('<h2>שלום, '+u.username+'</h2>'+(u.role==='admin'?'<p><a href="/admin/users">ניהול משתמשים</a></p>':'')+'<p>התחברת בהצלחה. <a href="/events.html">חזרה לאירועים</a></p><form method="post" action="/logout"><button>יציאה</button></form>'));});
let attempts=0,windowStart=Date.now();
app.post('/login',async(req,res)=>{if(Date.now()-windowStart>60000){attempts=0;windowStart=Date.now();}if(++attempts>20)return res.status(429).send(login('<p>נא לנסות שוב בעוד דקה.</p>'));const name=String(req.body.username||'').trim().toLowerCase();const password=req.body.password;const u=(await pool.query('SELECT * FROM cloud_users WHERE username=$1 AND active',[name])).rows[0];if(!u||!await auth.verifyPassword(password,u.password_hash))return res.status(401).send(login('<p>שם משתמש או סיסמה שגויים.</p>'));const t=crypto.randomBytes(32).toString('hex');await pool.query("DELETE FROM cloud_sessions WHERE expires_at<=now()");await pool.query("INSERT INTO cloud_sessions VALUES($1,$2,now()+interval '12 hours')",[auth.digest(t),name]);res.cookie('elia_session',t,{httpOnly:true,secure:true,sameSite:'strict',maxAge:43200000,path:'/'});res.redirect(303,'/');});
app.post('/logout',async(req,res)=>{const t=token(req);if(t)await pool.query('DELETE FROM cloud_sessions WHERE token_hash=$1',[auth.digest(t)]);res.clearCookie('elia_session',{httpOnly:true,secure:true,sameSite:'strict',path:'/'});res.redirect(303,'/');});
async function adminOnly(req,res,next){const u=await user(req);if(!u||u.role!=='admin')return res.sendStatus(403);next();}
app.get('/admin/users',adminOnly,async(req,res)=>{
 const rows=(await pool.query("SELECT username,role,active FROM cloud_users WHERE username IN ('ofer','roni','ofri','rotem') ORDER BY username")).rows;
 res.send(page('<h2>ניהול משתמשים</h2><p><a href="/">חזרה</a></p>'+rows.map(u=>'<section style="border-top:1px solid #ccd4df;padding:12px 0"><strong>'+u.username+'</strong> — '+(u.role==='admin'?'מנהל':'משתמש')+' — '+(u.active?'פעיל':'לא פעיל')+(u.username==='ofer'?'': '<form method="post" action="/admin/users/password"><input type="hidden" name="username" value="'+u.username+'"><label>סיסמה חדשה<input type="password" name="password" minlength="12" maxlength="128" required autocomplete="new-password"></label><button>הגדרת סיסמה והפעלה</button></form><form method="post" action="/admin/users/disable"><input type="hidden" name="username" value="'+u.username+'"><button>השבתת חשבון</button></form>')+'</section>').join('')));
});
async function changeAccount(req,res,disable){
 const name=req.body.username;
 if(!['roni','ofri','rotem'].includes(name))return res.sendStatus(400);
 if(!disable&&(typeof req.body.password!=='string'||req.body.password.length<12||req.body.password.length>128))return res.status(400).send('Password must contain 12–128 characters');
 const hash=disable?null:await auth.hashPassword(req.body.password);
 const client=await pool.connect();try{await client.query('BEGIN');if(disable)await client.query("UPDATE cloud_users SET active=false WHERE username=$1 AND role='user'",[name]);else await client.query("UPDATE cloud_users SET password_hash=$1,active=true WHERE username=$2 AND role='user'",[hash,name]);await client.query('DELETE FROM cloud_sessions WHERE username=$1',[name]);await client.query('COMMIT');}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}res.redirect(303,'/admin/users');
}
app.post('/admin/users/password',adminOnly,(req,res)=>changeAccount(req,res,false));
app.post('/admin/users/disable',adminOnly,(req,res)=>changeAccount(req,res,true));
require('./cloud-shape-movements.cjs').register(app,pool,user);
cloudEvents.register(app,pool,user);
require('./cloud-tel-aviv-municipality.cjs').register(app,pool,user);
require('./cloud-supervisors.cjs').register(app,pool,user);
require('./cloud-client-review.cjs').register(app,pool,user);
require('./cloud-meeting-background.cjs').register(app,pool,user);
cloudContacts.register(app,pool,user);
cloudTasks.register(app,pool,user);
require('./cloud-memo.cjs').register(app,pool,user);
cloudRequests.register(app,pool,user);
app.post('/api/gtfs/sign-details',async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 const ids=req.body?.routeIds,codes=req.body?.stopCodes;
 if(!Array.isArray(ids)||ids.length>500||!ids.every(x=>typeof x==='string'&&x.length<=200)||!Array.isArray(codes)||codes.length>1000||!codes.every(x=>typeof x==='string'&&/^\d{4,5}$/.test(x)))return res.sendStatus(400);
 const c=await pool.connect();try{await c.query('BEGIN READ ONLY');await c.query("SET LOCAL statement_timeout='20s'");
 const routes=(await c.query(`SELECT r.route_id,r.route_short_name,a.agency_name,r.route_long_name FROM elia_gtfs.routes r LEFT JOIN elia_gtfs.agency a USING(agency_id) WHERE r.route_id=ANY($1::text[])`,[ids])).rows;
 const stops=(await c.query(`SELECT stop_id,stop_code,stop_name,to_jsonb(s)->>'stop_desc' AS address FROM elia_gtfs.stops s WHERE stop_code=ANY($1::text[])`,[codes])).rows;
 const terminals=(await c.query(`WITH patterns AS (SELECT DISTINCT ON (route_id,shape_id,direction_id,trip_headsign) route_id,trip_id,shape_id,direction_id,trip_headsign FROM elia_gtfs.trips WHERE route_id=ANY($1::text[]) ORDER BY route_id,shape_id,direction_id,trip_headsign,trip_id) SELECT DISTINCT p.route_id,p.shape_id,p.direction_id,p.trip_headsign,s.stop_name,s.stop_code,to_jsonb(s)->>'stop_desc' AS address FROM patterns p JOIN LATERAL (SELECT stop_id FROM elia_gtfs.stop_times WHERE trip_id=p.trip_id ORDER BY stop_sequence DESC LIMIT 1) last ON true JOIN elia_gtfs.stops s USING(stop_id) LIMIT 5001`,[ids])).rows;
 if(terminals.length>5000)throw Error('terminal limit');await c.query('COMMIT');res.json({routes,stops,terminals});
 }catch(e){await c.query('ROLLBACK').catch(()=>{});console.error('sign details',e.message);res.status(503).json({error:'GTFS lookup failed'})}finally{c.release()}
});
app.get('/api/gtfs/stops',async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 const found=await pool.query("SELECT to_regclass('elia_gtfs.snapshot') AS name");
 if(!found.rows[0].name)return res.json({status:'not_imported',stops:[]});
 const bounds=String(req.query.bounds||'').split(',').map(Number);
 if(bounds.length!==4||!bounds.every(Number.isFinite)||bounds[0]>=bounds[2]||bounds[1]>=bounds[3]||bounds[0]<-180||bounds[2]>180||bounds[1]<-90||bounds[3]>90||bounds[2]-bounds[0]>.15||bounds[3]-bounds[1]>.15)return res.sendStatus(400);
 const result=await pool.query("SELECT stop_id,stop_code,stop_name,stop_lat,stop_lon FROM elia_gtfs.stops WHERE stop_lon BETWEEN $1 AND $3 AND stop_lat BETWEEN $2 AND $4 AND (location_type IS NULL OR location_type=0) ORDER BY stop_id LIMIT 2001",bounds);
 return res.json({status:'ready',truncated:result.rows.length>2000,stops:result.rows.slice(0,2000)});
});
app.get('/api/gtfs/successors',async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 const found=await pool.query("SELECT to_regclass('elia_gtfs.snapshot') AS name");
 if(!found.rows[0].name)return res.json({status:'not_imported',stops:[]});
 const id=String(req.query.stop_id||'');if(!id||id.length>200)return res.sendStatus(400);
 const result=await pool.query("SELECT DISTINCT s.stop_id,s.stop_code,s.stop_name,s.stop_lat,s.stop_lon FROM elia_gtfs.stop_times a JOIN LATERAL (SELECT b.stop_id FROM elia_gtfs.stop_times b WHERE b.trip_id=a.trip_id AND b.stop_sequence>a.stop_sequence ORDER BY b.stop_sequence LIMIT 1) n ON true JOIN elia_gtfs.stops s ON s.stop_id=n.stop_id WHERE a.stop_id=$1 AND s.stop_id<>$1 LIMIT 2001",[id]);
 return res.json({status:'ready',truncated:result.rows.length>2000,stops:result.rows.slice(0,2000)});
});

app.post('/api/gtfs/polygon-movements',async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 if(req.get('origin')!=='https://elia-copilot.onrender.com')return res.sendStatus(403);
 const ring=req.body?.ring;
 if(!Array.isArray(ring)||ring.length<4||ring.length>501||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90)||ring[0].join(',')!==ring.at(-1).join(','))return res.sendStatus(400);
 const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]),bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
 if(bounds[2]-bounds[0]>.15||bounds[3]-bounds[1]>.15)return res.sendStatus(400);
 function inside(x,y){let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [a,b]=ring[j],[c,d]=ring[i];const dx=c-a,dy=d-b;if(Math.abs(dx)+Math.abs(dy)>0&&Math.abs((x-a)*dy-(y-b)*dx)<1e-10&&x>=Math.min(a,c)-1e-9&&x<=Math.max(a,c)+1e-9&&y>=Math.min(b,d)-1e-9&&y<=Math.max(b,d)+1e-9)return true;if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit}return hit}
 const client=await pool.connect();
 try{
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');await client.query("SET LOCAL statement_timeout='30s'");
  const found=await client.query("SELECT to_regclass('elia_gtfs.snapshot') AS name");
  if(!found.rows[0].name){await client.query('COMMIT');return res.json({status:'not_imported'})}
  const candidates=await client.query("SELECT stop_id,stop_code,stop_name,stop_lat,stop_lon FROM elia_gtfs.stops WHERE stop_lon BETWEEN $1 AND $3 AND stop_lat BETWEEN $2 AND $4 AND (location_type IS NULL OR location_type=0)",bounds);
  const stops=candidates.rows.filter(p=>inside(Number(p.stop_lon),Number(p.stop_lat))),ids=stops.map(p=>p.stop_id);
  if(ids.length>200){await client.query('ROLLBACK');return res.status(422).json({error:'too_many_stops'})}
  const r=await client.query(`
   WITH edges AS (
    SELECT a.stop_id AS f,n.stop_id AS t FROM elia_gtfs.stop_times a JOIN LATERAL (SELECT b.stop_id FROM elia_gtfs.stop_times b WHERE b.trip_id=a.trip_id AND b.stop_sequence>a.stop_sequence ORDER BY b.stop_sequence LIMIT 1)n ON true WHERE a.stop_id=ANY($1::text[])
    UNION
    SELECT n.stop_id,a.stop_id FROM elia_gtfs.stop_times a JOIN LATERAL (SELECT b.stop_id FROM elia_gtfs.stop_times b WHERE b.trip_id=a.trip_id AND b.stop_sequence<a.stop_sequence ORDER BY b.stop_sequence DESC LIMIT 1)n ON true WHERE a.stop_id=ANY($1::text[])
   )
   SELECT e.f AS "fromStopId",e.t AS "toStopId",jsonb_build_object('stop_id',f.stop_id,'stop_code',f.stop_code,'stop_name',f.stop_name,'stop_lat',f.stop_lat,'stop_lon',f.stop_lon) AS "fromStop",jsonb_build_object('stop_id',t.stop_id,'stop_code',t.stop_code,'stop_name',t.stop_name,'stop_lat',t.stop_lat,'stop_lon',t.stop_lon) AS "toStop" FROM edges e JOIN elia_gtfs.stops f ON f.stop_id=e.f JOIN elia_gtfs.stops t ON t.stop_id=e.t WHERE e.f<>e.t LIMIT 2001
  `,[ids]);
  await client.query('COMMIT');if(r.rows.length>2000)return res.status(422).json({error:'too_many_movements'});
  return res.json({status:'ready',stops,movements:r.rows});
 }catch(e){await client.query('ROLLBACK').catch(()=>{});console.error('polygon movements',e.code||e.message);return res.status(503).json({status:'error'})}finally{client.release()}
});

app.post('/api/gtfs/affected-routes',async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 if(req.get('origin')!=='https://elia-copilot.onrender.com')return res.sendStatus(403);
 const pairs=req.body?.movements;
 const shapeIds=req.body?.shapeIds||[];
 const serviceDates=req.body?.serviceDates??null;
 const windows=req.body?.windows??null,ring=req.body?.ring??null;
 const validStamp=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(x)&&Number.isFinite(Date.parse(x+'Z'));
 if(windows!==null&&(!Array.isArray(windows)||!windows.length||windows.length>100||!windows.every(w=>Array.isArray(w)&&w.length===2&&w.every(validStamp)&&w[0]<w[1]&&Date.parse(w[1]+'Z')-Date.parse(w[0]+'Z')<=93*86400000)))return res.sendStatus(400);
 if(windows&&(!Array.isArray(ring)||ring.length<4||ring.length>501||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||ring[0].join(',')!==ring.at(-1).join(',')))return res.sendStatus(400);

 const validServiceDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
 if(serviceDates!==null&&(!Array.isArray(serviceDates)||!serviceDates.length||serviceDates.length>93||!serviceDates.every(validServiceDate)))return res.sendStatus(400);
 if(!Array.isArray(shapeIds)||shapeIds.length>2000||shapeIds.some(x=>typeof x!=='string'||!x||x.length>200))return res.sendStatus(400);
 if(!Array.isArray(pairs)||pairs.length>2000||pairs.some(p=>!p||typeof p.fromStopId!=='string'||typeof p.toStopId!=='string'||!p.fromStopId||!p.toStopId||p.fromStopId.length>200||p.toStopId.length>200||p.fromStopId===p.toStopId))return res.sendStatus(400);
 if(!pairs.length&&!shapeIds.length)return res.json({status:'ready',variants:[],tripCount:0});
 const client=await pool.connect();
 try{
  await client.query('BEGIN READ ONLY');
  await client.query("SET LOCAL statement_timeout='30s'");
  const found=await client.query("SELECT to_regclass('elia_gtfs.snapshot') AS name");
  if(!found.rows[0].name){await client.query('COMMIT');return res.json({status:'not_imported',variants:[]})}
  const snap=await client.query("SELECT imported_at,sha256 FROM elia_gtfs.snapshot WHERE singleton=true");
  if(!snap.rows.length){await client.query('COMMIT');return res.json({status:'not_imported',variants:[]})}
  let calendarFiltered=false,calendarWarning=null;
  if(serviceDates){const coverage=(await client.query("SELECT min(first_date) AS first_date,max(last_date) AS last_date FROM (SELECT min(start_date) AS first_date,max(end_date) AS last_date FROM elia_gtfs.calendar UNION ALL SELECT min(date),max(date) FROM elia_gtfs.calendar_dates) c")).rows[0];const dates=serviceDates.map(d=>d.replace(/-/g,'')).sort();const preceding=new Date(serviceDates.slice().sort()[0]+'T12:00:00Z');preceding.setUTCDate(preceding.getUTCDate()-1);const earliest=preceding.toISOString().slice(0,10).replace(/-/g,'');calendarFiltered=!!(coverage?.first_date&&coverage?.last_date&&earliest>=coverage.first_date&&dates.at(-1)<=coverage.last_date);if(!calendarFiltered)calendarWarning='outside_calendar_coverage'}

  if(windows&&shapeIds.length&&!pairs.length){
   const {passageRanges}=require('./cloud-shape-movements.cjs');
   const dayMs=86400000,win=windows.map(w=>w.map(x=>Date.parse(x+'Z')));
   const dates=new Set();for(const [a,z] of win)for(let d=Math.floor(a/dayMs)*dayMs-dayMs;d<=Math.floor((z-1)/dayMs)*dayMs;d+=dayMs)dates.add(new Date(d).toISOString().slice(0,10));
   const query=(text,values)=>client.query({text,values,query_timeout:35000});
   const geom=await query('SELECT shape_id,shape_pt_lon AS lon,shape_pt_lat AS lat FROM elia_gtfs.shapes WHERE shape_id=ANY($1::text[]) ORDER BY shape_id,shape_pt_sequence LIMIT 600001',[shapeIds]);
   if(geom.rows.length>600000)throw Error('shape limit');
   const shapes=new Map();for(const p of geom.rows){if(!shapes.has(p.shape_id))shapes.set(p.shape_id,[]);shapes.get(p.shape_id).push([Number(p.lon),Number(p.lat)])}
   const trips=await query(`
    WITH days AS (SELECT d::date service_date FROM unnest($2::text[]) d),
    active AS (
     SELECT c.service_id,d.service_date FROM days d JOIN elia_gtfs.calendar c ON to_char(d.service_date,'YYYYMMDD') BETWEEN c.start_date AND c.end_date
     WHERE (CASE EXTRACT(ISODOW FROM d.service_date)::int WHEN 1 THEN c.monday WHEN 2 THEN c.tuesday WHEN 3 THEN c.wednesday WHEN 4 THEN c.thursday WHEN 5 THEN c.friday WHEN 6 THEN c.saturday WHEN 7 THEN c.sunday END)='1'
     AND NOT EXISTS(SELECT 1 FROM elia_gtfs.calendar_dates x WHERE x.service_id=c.service_id AND x.date=to_char(d.service_date,'YYYYMMDD') AND x.exception_type=2)
     UNION SELECT x.service_id,d.service_date FROM days d JOIN elia_gtfs.calendar_dates x ON x.date=to_char(d.service_date,'YYYYMMDD') AND x.exception_type=1
    ), svc AS (SELECT service_id,array_agg(service_date::text) dates FROM active GROUP BY service_id),
    candidates AS MATERIALIZED (SELECT t.*,svc.dates FROM elia_gtfs.trips t LEFT JOIN svc USING(service_id) WHERE t.shape_id=ANY($1::text[]) AND (NOT $3::boolean OR svc.dates IS NOT NULL))
    SELECT t.trip_id,t.route_id,t.direction_id,t.shape_id,t.dates,r.route_short_name,r.route_long_name,r.route_desc,r.route_type,r.agency_id,a.agency_name,
    (SELECT jsonb_agg(jsonb_build_object('id',st.stop_id,'lon',s.stop_lon,'lat',s.stop_lat,'arr',st.arrival_time,'dep',st.departure_time) ORDER BY st.stop_sequence)
     FROM elia_gtfs.stop_times st LEFT JOIN elia_gtfs.stops s USING(stop_id) WHERE st.trip_id=t.trip_id) stops
    FROM candidates t JOIN elia_gtfs.routes r USING(route_id) LEFT JOIN elia_gtfs.agency a USING(agency_id) WHERE COALESCE(a.agency_name,'') NOT LIKE '%תבל%' LIMIT 20001
   `,[shapeIds,[...dates],calendarFiltered]);
   if(trips.rows.length>20000)throw Error('trip limit');
   await client.query('COMMIT');
   const secs=v=>{const m=String(v||'').match(/^(\d{1,3}):([0-5]\d):([0-5]\d)$/);return m?+m[1]*3600+ +m[2]*60+ +m[3]:null};
   const cache=new Map(),groups=new Map(),hits=new Set(),occurrences=[];const includeOccurrences=req.body?.includeTripOccurrences===true&&calendarFiltered;let unresolved=0;
   for(const trip of trips.rows){
    const stops=trip.stops||[],k=JSON.stringify([trip.shape_id,stops.map(s=>s.id)]);
    if(!cache.has(k))cache.set(k,shapes.has(trip.shape_id)&&stops.length?passageRanges(shapes.get(trip.shape_id),stops,ring):null);
    const ranges=cache.get(k);let unknown=!ranges,match=false;const matchedWindows=new Set();const unknownWindows=new Set(),matchedDates=new Set(),unknownDates=new Set();
    if(ranges)for(const [a,b] of ranges){
     const lo=secs(stops[a].arr)??secs(stops[a].dep),hi=secs(stops[b].dep)??secs(stops[b].arr);
     if(lo===null||hi===null||hi<lo){unknown=true;continue}
     const bases=calendarFiltered?(trip.dates||[]).map(d=>Date.parse(d+'T00:00:00Z')):[...dates].map(d=>Date.parse(d+'T00:00:00Z'));
     for(let wi=0;wi<win.length;wi++){const [x,y]=win[wi];for(const base of bases)if(base+lo*1000<y&&base+hi*1000>=x){match=true;matchedWindows.add(wi);if(includeOccurrences)matchedDates.add(new Date(base).toISOString().slice(0,10))}}
    }
    if(unknown){const bases=calendarFiltered?(trip.dates||[]).map(d=>Date.parse(d+'T00:00:00Z')):[...dates].map(d=>Date.parse(d+'T00:00:00Z'));const known=stops.flatMap(st=>[secs(st.arr),secs(st.dep)]).filter(x=>x!==null);const lo=known.length?Math.min(...known):null,hi=known.length?Math.max(...known):null;for(let wi=0;wi<win.length;wi++){const [x,y]=win[wi];for(const base of bases)if(lo===null||hi===null||(base+lo*1000<y&&base+hi*1000>=x)){unknownWindows.add(wi);if(includeOccurrences)unknownDates.add(new Date(base).toISOString().slice(0,10))}}}unknown=unknownWindows.size>0;if(!match&&!unknown)continue;if(unknown&&!match)unresolved++;
    if(includeOccurrences){for(const date of matchedDates)occurrences.push([trip.trip_id,date,String(trip.route_id),1]);for(const date of unknownDates)if(!matchedDates.has(date))occurrences.push([trip.trip_id,date,String(trip.route_id),0]);}hits.add(trip.trip_id);const key=JSON.stringify([trip.route_id,trip.direction_id,trip.shape_id]);if(!groups.has(key)){const {stops,dates,trip_id,...v}=trip;groups.set(key,{...v,trip_count:0,movements:[],unresolved_count:0,window_counts:windows.map(()=>0),window_unresolved:windows.map(()=>0)})}const v=groups.get(key);v.trip_count++;if(unknown&&!match)v.unresolved_count++;for(const wi of matchedWindows)v.window_counts[wi]++;for(const wi of unknownWindows)if(!matchedWindows.has(wi))v.window_unresolved[wi]++;
   }
   return res.json({status:'ready',calendarFiltered,calendarWarning,serviceDates,snapshot:snap.rows[0],windows,hourFiltered:true,timeMethod:'stop_brackets_v2',unresolvedTripCount:unresolved,tripCount:hits.size,variants:[...groups.values()],...(includeOccurrences?{tripOccurrences:occurrences}:{})});
  }
  const result=await client.query({text:`
   WITH pairs AS (SELECT DISTINCT x.from_id,x.to_id FROM jsonb_to_recordset($1::jsonb) AS x(from_id text,to_id text)),
   hits AS MATERIALIZED (
    SELECT DISTINCT a.trip_id,p.from_id,p.to_id
    FROM pairs p JOIN elia_gtfs.stop_times a ON a.stop_id=p.from_id
    JOIN LATERAL (SELECT b.stop_id FROM elia_gtfs.stop_times b WHERE b.trip_id=a.trip_id AND b.stop_sequence>a.stop_sequence ORDER BY b.stop_sequence LIMIT 1) n ON n.stop_id=p.to_id
   ), spatial_hits AS MATERIALIZED (SELECT trip_id,from_id,to_id FROM hits UNION ALL SELECT trip_id,NULL::text,NULL::text FROM elia_gtfs.trips WHERE shape_id=ANY($2::text[])),
   days AS (SELECT DISTINCT d::date AS service_date,false AS carryover FROM unnest($3::text[]) d UNION SELECT DISTINCT d::date-1,true FROM unnest($3::text[]) d),
   active_services AS MATERIALIZED (
    SELECT DISTINCT c.service_id,d.carryover FROM days d JOIN elia_gtfs.calendar c ON to_char(d.service_date,'YYYYMMDD') BETWEEN c.start_date AND c.end_date
    WHERE (CASE EXTRACT(ISODOW FROM d.service_date)::int WHEN 1 THEN c.monday WHEN 2 THEN c.tuesday WHEN 3 THEN c.wednesday WHEN 4 THEN c.thursday WHEN 5 THEN c.friday WHEN 6 THEN c.saturday WHEN 7 THEN c.sunday END)='1'
    AND NOT EXISTS(SELECT 1 FROM elia_gtfs.calendar_dates x WHERE x.service_id=c.service_id AND x.date=to_char(d.service_date,'YYYYMMDD') AND x.exception_type=2)
    UNION SELECT x.service_id,d.carryover FROM days d JOIN elia_gtfs.calendar_dates x ON x.date=to_char(d.service_date,'YYYYMMDD') AND x.exception_type=1
   ), service_flags AS MATERIALIZED (
    SELECT service_id,bool_or(NOT carryover) AS same_day,bool_or(carryover) AS prior_day FROM active_services GROUP BY service_id
   ), candidate_trips AS MATERIALIZED (
    SELECT t.trip_id,t.service_id FROM (SELECT DISTINCT trip_id FROM spatial_hits) h JOIN elia_gtfs.trips t USING(trip_id) JOIN elia_gtfs.routes r ON r.route_id=t.route_id LEFT JOIN elia_gtfs.agency a ON a.agency_id=r.agency_id WHERE COALESCE(a.agency_name,'') NOT LIKE '%תבל%'
   ), eligible_trips AS MATERIALIZED (
    SELECT t.trip_id FROM candidate_trips t LEFT JOIN service_flags f USING(service_id)
    WHERE CASE WHEN NOT $4::boolean THEN true WHEN f.same_day THEN true WHEN f.prior_day THEN EXISTS(
      SELECT 1 FROM elia_gtfs.stop_times st WHERE st.trip_id=t.trip_id AND (
       st.arrival_time ~ '^(2[4-9]|[3-9][0-9]|[0-9]{3,}):' OR st.departure_time ~ '^(2[4-9]|[3-9][0-9]|[0-9]{3,}):'
      )
    ) ELSE false END
   ), all_hits AS MATERIALIZED (
    SELECT h.* FROM spatial_hits h JOIN eligible_trips e USING(trip_id)
   ), grouped AS (
    SELECT t.route_id,t.direction_id,t.shape_id,
     count(DISTINCT h.trip_id)::integer AS trip_count,
     COALESCE(jsonb_agg(DISTINCT jsonb_build_object('fromStopId',h.from_id,'toStopId',h.to_id)) FILTER (WHERE h.from_id IS NOT NULL),'[]'::jsonb) AS movements
    FROM all_hits h JOIN elia_gtfs.trips t USING(trip_id)
    GROUP BY t.route_id,t.direction_id,t.shape_id
   )
   SELECT g.*,r.route_short_name,r.route_long_name,r.route_desc,r.route_type,r.agency_id,a.agency_name,
    (SELECT count(DISTINCT trip_id)::integer FROM all_hits) AS total_trip_count
   FROM grouped g JOIN elia_gtfs.routes r USING(route_id) LEFT JOIN elia_gtfs.agency a USING(agency_id)
   ORDER BY a.agency_name,r.route_short_name,g.route_id,g.direction_id,g.shape_id
  `,values:[JSON.stringify(pairs.map(p=>({from_id:p.fromStopId,to_id:p.toStopId}))),shapeIds,serviceDates||[],calendarFiltered],query_timeout:35000});
  await client.query('COMMIT');
  return res.json({status:'ready',calendarFiltered,calendarWarning,serviceDates,snapshot:snap.rows[0],tripCount:result.rows[0]?.total_trip_count||0,variants:result.rows.map(({total_trip_count,...row})=>row)});
 }catch(e){await client.query('ROLLBACK').catch(()=>{});console.error('GTFS affected routes',e.code||e.message,e.code==='57014'?'statement timeout':'');return res.status(503).json({status:'error'})}finally{client.release()}
});
app.get('/api/gtfs/route-patterns',async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 const id=String(req.query.route_id||'');const shapes=String(req.query.shape_ids||'').split(',').filter(Boolean);
 if(!id||id.length>200||shapes.length>50||shapes.some(x=>x.length>200))return res.sendStatus(400);
 try{
 const result=await pool.query(`
 WITH sequences AS (
 SELECT t.trip_id,t.shape_id,array_agg(st.stop_id ORDER BY st.stop_sequence) AS stop_ids
 FROM elia_gtfs.trips t JOIN elia_gtfs.stop_times st USING(trip_id)
 WHERE t.route_id=$1 AND (cardinality($2::text[])=0 OR t.shape_id=ANY($2::text[]))
 GROUP BY t.trip_id,t.shape_id
 ), patterns AS (
 SELECT shape_id,stop_ids,count(*)::integer AS trip_count,min(trip_id) AS sample_trip
 FROM sequences GROUP BY shape_id,stop_ids
 )
 SELECT p.shape_id,p.sample_trip,p.trip_count,
 (SELECT jsonb_agg(jsonb_build_object('stop_id',s.stop_id,'stop_code',s.stop_code,'stop_name',s.stop_name,'stop_lat',s.stop_lat,'stop_lon',s.stop_lon,'position',u.pos) ORDER BY u.pos)
 FROM unnest(p.stop_ids) WITH ORDINALITY u(id,pos) JOIN elia_gtfs.stops s ON s.stop_id=u.id) AS stops
 FROM patterns p ORDER BY trip_count DESC,sample_trip LIMIT 101
 `,[id,shapes]);
 return res.json({patterns:result.rows.slice(0,100),truncated:result.rows.length>100});
 }catch(e){console.error('GTFS route patterns',e.code||e.message);return res.status(503).json({status:'error'})}
});
app.get('/api/gtfs/route-shapes',async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 const routeId=String(req.query.route_id||'');const ids=String(req.query.shape_ids||'').split(',').filter(Boolean);
 if(!routeId||routeId.length>200||ids.length>50||ids.some(x=>x.length>200))return res.sendStatus(400);
 try{
  const result=await pool.query(`SELECT s.shape_id,s.shape_pt_lat,s.shape_pt_lon FROM elia_gtfs.shapes s
   WHERE s.shape_id=ANY($2::text[]) AND EXISTS(SELECT 1 FROM elia_gtfs.trips t WHERE t.route_id=$1 AND t.shape_id=s.shape_id)
   ORDER BY s.shape_id,s.shape_pt_sequence LIMIT 100001`,[routeId,ids]);
  if(result.rows.length>100000)return res.status(413).json({status:'too_large'});
  const shapes=new Map();for(const r of result.rows){if(!shapes.has(r.shape_id))shapes.set(r.shape_id,[]);if(r.shape_pt_lat!==null&&r.shape_pt_lon!==null)shapes.get(r.shape_id).push([r.shape_pt_lat,r.shape_pt_lon])}
  return res.json({shapes:[...shapes].map(([id,points])=>({id,points}))});
 }catch(e){console.error('GTFS route shapes',e.code||e.message);return res.status(503).json({status:'error'})}
});
app.post('/api/gtfs/stop-addresses',async(req,res)=>{
 const u=await user(req);if(!u)return res.sendStatus(401);if(u.role!=='admin')return res.sendStatus(403);
 const rows=req.body?.rows;if(!Array.isArray(rows)||!rows.length||rows.length>60000||!rows.every(x=>x&&typeof x.id==='string'&&x.id.length<=100&&typeof x.code==='string'&&x.code.length<=30&&typeof x.address==='string'&&x.address.length<=1000))return res.sendStatus(400);
 const c=await pool.connect();try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(77102601)');await c.query('ALTER TABLE elia_gtfs.stops ADD COLUMN IF NOT EXISTS stop_desc text');
 const valid=rows.filter(x=>x.id&&x.code&&x.address.trim());const result=await c.query("WITH input AS (SELECT id,code,min(address) AS address FROM jsonb_to_recordset($1::jsonb) AS x(id text,code text,address text) GROUP BY id,code HAVING count(DISTINCT address)=1) UPDATE elia_gtfs.stops s SET stop_desc=i.address FROM input i WHERE s.stop_id=i.id AND s.stop_code::text=i.code AND s.stop_desc IS DISTINCT FROM i.address",[JSON.stringify(valid)]);
 const stats=(await c.query("SELECT count(*)::int AS total,count(*) FILTER (WHERE NULLIF(btrim(stop_desc),'') IS NOT NULL)::int AS addressed FROM elia_gtfs.stops")).rows[0];await c.query('COMMIT');res.json({updated:result.rowCount,...stats});
 }catch(e){await c.query('ROLLBACK').catch(()=>{});console.error('GTFS address import failed',e.message);res.status(500).json({error:'עדכון כתובות נכשל'})}finally{c.release()}
});
app.get('/api/gtfs/status',async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 const found=await pool.query("SELECT to_regclass('elia_gtfs.snapshot') AS name");
 if(!found.rows[0].name)return res.json({status:'not_imported'});
 const result=await pool.query(`SELECT s.imported_at,s.source,s.sha256,s.counts,s.project_counts,
 (SELECT count(DISTINCT stop_id)::int FROM elia_gtfs.project_stops) AS area_stops,
 (SELECT count(*)::int FROM (SELECT stop_id FROM elia_gtfs.project_stops GROUP BY stop_id HAVING count(DISTINCT project)>1) shared) AS shared_stops,
 (SELECT min(d) FROM (SELECT min(start_date) AS d FROM elia_gtfs.calendar UNION ALL SELECT min(date) FROM elia_gtfs.calendar_dates) dates) AS calendar_start,
 (SELECT max(d) FROM (SELECT max(end_date) AS d FROM elia_gtfs.calendar UNION ALL SELECT max(date) FROM elia_gtfs.calendar_dates) dates) AS calendar_end
 FROM elia_gtfs.snapshot s WHERE singleton=true`);
 return res.json(result.rows.length?{status:'ready',...result.rows[0]}:{status:'not_imported'});
});
// Built-in OSM roads and the matcher are available only to authenticated users.
app.get('/api/presentation/road-matcher.js',async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 res.type('application/javascript').sendFile(path.join(__dirname,'road-matcher.js'));
});
app.get('/api/presentation/osm-streets',async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 const file=path.join(__dirname,'data','osm','elia_streets.geojson.gz');
 res.type('application/geo+json');res.vary('Accept-Encoding');
 if(req.acceptsEncodings('gzip')){res.set('Content-Encoding','gzip');return res.sendFile(file);}
 const fs=require('node:fs'),zlib=require('node:zlib');
 require('node:stream').pipeline(fs.createReadStream(file),zlib.createGunzip(),res,err=>{if(err)console.error('OSM dataset stream failed',err.message)});
});
app.get('/data/geography/:filename',async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 const allowed=new Set(["purple_line.geojson","purple_line_buffer_1km.geojson","brown_line.geojson","brown_line_buffer_1km.geojson","green_line.geojson","green_line_buffer_1km.geojson","rishon_metro.geojson","rishon_metro_buffer_1km.geojson","holon_metro.geojson","holon_metro_buffer_1km.geojson"]);
 if(!allowed.has(req.params.filename))return res.sendStatus(404);
 res.type('application/geo+json');res.sendFile(path.join(__dirname,'data','geography',req.params.filename));
});
app.get('/vendor/xlsx.full.min.js',async(req,res)=>{if(!await user(req))return res.sendStatus(401);res.type('application/javascript');res.sendFile(require.resolve('xlsx/dist/xlsx.full.min.js'));});
// Municipal meeting intake uses the existing, authenticated events API.
app.get('/municipal-intake.html',async(req,res)=>{
 if(!await user(req))return res.redirect('/');
 res.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob: https://tile.openstreetmap.org; connect-src 'self' https://nominatim.openstreetmap.org; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
 res.set('X-Robots-Tag','noindex, nofollow');
 res.sendFile(path.join(__dirname,'municipal-intake.html'));
});
app.get('/municipal-import.html',async(req,res)=>{
 if(!await user(req))return res.redirect('/');
 return res.redirect('/municipal-intake.html');
});
app.get(['/events.html','/event-distribution.html','/memo.html','/municipality-meeting.html','/segments.html','/contacts.html','/mail-generator.html','/word-generator.html','/work-importer.html','/sign-generator.html','/notice-template.html','/presentation-editor.html','/data-status.html','/tasks.html','/requests.html'],async(req,res)=>{
 if(!await user(req))return res.redirect('/');
 res.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'"+(['/work-importer.html','/municipality-meeting.html'].includes(req.path)?' \'self\'':'')+"; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
 if(['/sign-generator.html','/notice-template.html'].includes(req.path))res.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline' https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/ https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/ https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/ https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/ https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/ https://cdn.jsdelivr.net/npm/jspdf@2.5.2/ https://cdn.jsdelivr.net/npm/jszip@3.10.1/ https://unpkg.com/html2canvas@1.4.1/ https://unpkg.com/jspdf@2.5.2/ https://unpkg.com/jszip@3.10.1/; worker-src blob: https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self' https://open-bus-stride-api.hasadna.org.il https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/ blob: data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
 if(req.path==='/presentation-editor.html')res.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/dist/leaflet.js https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js; style-src 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/dist/leaflet.css; img-src 'self' data: blob: https://api.mapbox.com https://tile.openstreetmap.org https://*.basemaps.cartocdn.com https://unpkg.com/leaflet@1.9.4/dist/images/; connect-src 'self' https://nominatim.openstreetmap.org https://api.mapbox.com https://tile.openstreetmap.org https://*.basemaps.cartocdn.com blob: data:; font-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
 if(req.path==='/mail-generator.html'&&req.query.approval==='purple')res.set('Content-Security-Policy',res.get('Content-Security-Policy')+"; frame-src 'self'");
 if(['/presentation-editor.html','/events.html'].includes(req.path))res.set('Content-Security-Policy',res.get('Content-Security-Policy').replace("script-src 'unsafe-inline'","script-src 'unsafe-inline' 'self'"));
 if(req.path==='/presentation-editor.html'&&/^[a-f0-9-]{36}$/i.test(String(req.query.batchPdf||''))){res.set('Content-Security-Policy',res.get('Content-Security-Policy').replace("frame-ancestors 'none'","frame-ancestors 'self'"));res.set('X-Frame-Options','SAMEORIGIN');}
 if(req.path==='/data-status.html')res.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/dist/leaflet.js; style-src 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/dist/leaflet.css; img-src 'self' data: blob: https://tile.openstreetmap.org https://api.mapbox.com https://unpkg.com/leaflet@1.9.4/dist/images/; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
 if(req.path==='/events.html')res.set('Content-Security-Policy',res.get('Content-Security-Policy').replace("script-src 'unsafe-inline'","script-src 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/dist/leaflet.js").replace("style-src 'unsafe-inline'","style-src 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/dist/leaflet.css").replace("img-src 'self' data: blob:","img-src 'self' data: blob: https://tile.openstreetmap.org https://api.mapbox.com https://unpkg.com/leaflet@1.9.4/dist/images/")+"; frame-src 'self'");
 if(req.path==='/work-importer.html'){res.set('Content-Security-Policy',res.get('Content-Security-Policy').replace("frame-ancestors 'none'","frame-ancestors 'self'"));res.set('X-Frame-Options','SAMEORIGIN');}
 const html=await require('node:fs/promises').readFile(path.join(__dirname,req.path.slice(1)),'utf8');
 res.type('html').send(html.replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi,nav=>{
 const retired=/<a\b[^>]*\bhref\s*=\s*["']\/(?:operator-publication(?:\.html)?\/?|(?:mail-generator|word-generator|work-importer|sign-generator|tasks|memo|requests|segments)\.html|site-plans\/inbox\/?)(?:[?#][^"']*)?["'][^>]*>[\s\S]*?<\/a>/gi;
 nav=nav.replace(retired,'');
 nav=nav.replace(/(<a\b[^>]*\bhref\s*=\s*["']\/municipality-meeting\.html["'][^>]*>)([\s\S]*?)(<\/a>)/gi,(_match,open,label,close)=>open+label.replace('ישיבת עיריית תל אביב','ישיבת עיריית ת"א')+close);
 nav=nav.replace(/(<a\b[^>]*\bhref\s*=\s*["']\/notice-template\.html["'][^>]*>)([\s\S]*?)(<\/a>)/gi,(_match,open,label,close)=>open+label.replace('הודעה על רקע קבוע','הודעה')+close);
 nav=nav.replace(/(<a\b[^>]*\bhref\s*=\s*["']\/contacts\.html["'][^>]*>)([\s\S]*?)(<\/a>)/gi,(_match,open,label,close)=>open+label.replace('קבוצות נמענים','נמענים')+close);
 nav=nav.replace(/(<a\b[^>]*\bhref\s*=\s*["']\/municipality\/tel-aviv\/?["'][^>]*>)[\s\S]*?(<\/a>)/gi,(_match,open,close)=>open+'מעקב עיריית ת"א'+close);
 nav=nav.replace(/(<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>)([\s\S]*?)(<\/a>)/gi,(_match,open,href,label,close)=>{
  const labels={'/events.html?archive=1':'🗃️ שבועות קודמים','/event-distribution.html':'📤 הפצת אירועים','/municipality-meeting.html':'🏛️ ישיבת עיריית ת"א','/municipality/tel-aviv':'📋 מעקב עיריית ת"א','/municipality/tel-aviv/':'📋 מעקב עיריית ת"א','/account':'👤 חשבון / יציאה'};
  return open+(Object.prototype.hasOwnProperty.call(labels,href)?labels[href]:label)+close;
 });
 if(!nav.includes('/municipal-intake.html'))nav=nav.replace(/(<a\b[^>]*\bhref\s*=\s*["']\/municipality-meeting\.html["'][^>]*>[\s\S]*?<\/a>)/i,'$1<a href="/municipal-intake.html">🗺️ קליטת ישיבת ת"א</a>');
 return nav;
}));
});
require('./cloud-site-plans.cjs').register(app,pool,user);
require('./cloud-operator-drafts.cjs').register(app,pool,user);
require('./cloud-operator-updates.cjs').register(app,pool,user);
app.use((err,req,res,next)=>{console.error('Request failed',req.path,err.type||err.code||err.name);if(res.headersSent)return next(err);res.status(err.type==='entity.too.large'?413:500).send(err.type==='entity.too.large'?'PDF payload too large':'Service error');});
auth.initialize(pool).then(()=>cloudEvents.initialize(pool)).then(()=>cloudContacts.initialize(pool)).then(()=>cloudTasks.initialize(pool)).then(()=>cloudRequests.initialize(pool)).then(()=>require('./cloud-meeting-background.cjs').initialize(pool)).then(()=>require('./cloud-memo.cjs').initialize(pool)).then(()=>require('./cloud-site-plans.cjs').initialize(pool)).then(()=>app.listen(Number(process.env.PORT||3000),'0.0.0.0')).catch(()=>{console.error('Database initialization failed');process.exit(1);});
