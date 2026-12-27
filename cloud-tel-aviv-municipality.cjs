'use strict';
const sectionOK=s=>/^PLW1\.(?:[1-9]|1[0-4])(?:\.\d+)*$/i.test(String(s||'').trim());
const iso=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s);
const plus=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
function week(now=new Date()){
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 const start=plus(today,-new Date(today+'T12:00:00Z').getUTCDay());return [start,plus(start,6)];
}
const clean=v=>typeof v==='string'||typeof v==='number'?String(v):'';
const esc=v=>clean(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plan=e=>e.planNumber||(sectionOK(e.segment)&&(!e.requestNumber||e.workId!==e.requestNumber)?e.workId:'')||'';
function rowsFor(events,start,end){
 const rows=[];
 for(const e of events){
  if(!e||typeof e!=='object')continue;
  const blocks=Array.isArray(e.blockages)&&e.blockages.length?e.blockages:[e];
  for(const b of blocks){
   if(!b||typeof b!=='object')continue;
   const segment=b.sourceSegment||e.segment;if(!sectionOK(segment))continue;
   const schedule={...e,...b};
   const dates=Array.isArray(schedule.selectedDates)?schedule.selectedDates.filter(iso):[];
   const continuous=schedule.workType==='עבודות רצופות';
   const from=schedule.dateFrom,to=schedule.dateTo||from;
   const overlaps=(continuous||!dates.length)?iso(from)&&iso(to)&&from<=end&&to>=start:dates.some(d=>d>=start&&d<=end);
   if(!overlaps)continue;
   const days=continuous?[]:dates.filter(d=>d>=start&&d<=end).sort();
   const displayDates=[...new Set(days.length?days:(iso(from)&&iso(to)?Array.from({length:7},(_,i)=>plus(start,i)).filter(d=>d>=from&&d<=to):[]))].sort();
   const groups=[];for(const d of displayDates){const last=groups[groups.length-1];if(last&&plus(last[last.length-1],1)===d)last.push(d);else groups.push([d]);}
   const fmt=d=>d.split('-').reverse().join('.');
   const weekday=d=>'אבגדהוז'[new Date(d+'T12:00:00Z').getUTCDay()]+'׳';
   const shortDate=d=>d.slice(8,10)+'.'+d.slice(5,7);
   const monthGroups=[];for(const g of groups){const a=g[0],z=g[g.length-1];const same=a.slice(0,7)===z.slice(0,7);const month=same?a.slice(0,7):null;const last=monthGroups[monthGroups.length-1];const part=a===z?a.slice(8,10):a.slice(8,10)+'-'+z.slice(8,10);if(month&&last?.month===month)last.parts.push(part);else if(month)monthGroups.push({month,parts:[part]});else monthGroups.push({month:null,text:a.slice(0,4)===z.slice(0,4)?shortDate(a)+'-'+fmt(z):fmt(a)+'-'+fmt(z)});}
   const dateText=monthGroups.map(g=>g.month?g.parts.join('+')+'.'+g.month.slice(5,7)+'.'+g.month.slice(0,4):g.text).join(' + ');
   const dayText=groups.map(g=>g.length===1?weekday(g[0]):weekday(g[0])+'–'+weekday(g[g.length-1])).join(' + ');
   const hours=days.length?days.map(d=>{const h=schedule.dailyHours?.[d]||schedule;return [h.timeFrom,h.timeTo].filter(Boolean).join('–')}).filter(Boolean):[];
   const uniqueHours=[...new Set(hours)];
   const timeText=uniqueHours.length>1?days.map(d=>{const h=schedule.dailyHours?.[d]||schedule;return d.split('-').reverse().join('.')+' '+[h.timeFrom,h.timeTo].filter(Boolean).join('–')}).join(' | '):uniqueHours[0]||[schedule.timeFrom,schedule.timeTo].filter(Boolean).join('–');
   const location=[b.street||e.street,b.fromStreet?'מ'+b.fromStreet:'',b.toStreet?'עד '+b.toStreet:'',...(Array.isArray(b.crossStreets)?b.crossStreets:[]),b.bothDirections?'בשני הכיוונים':b.direction].filter(Boolean).join(' ');
   rows.push({segment,title:location||e.eventTitle,plan:b.planNumber|| (segment===e.segment?plan(e):''),dateText,dayText,timeText,type:schedule.workType,impact:e.noTransitImpact===true?'לא':e.noTransitImpact===false?'כן':'לא צוין',status:e.eventStatus||''});
  }
 }
 return rows.sort((a,b)=>a.segment.localeCompare(b.segment,'en',{numeric:true})||a.dateText.localeCompare(b.dateText));
}
function register(app,pool,user){
 const handle=exportFile=>async(req,res)=>{
  res.set('X-Robots-Tag','noindex, nofollow');
  res.set('Cache-Control','no-store');
  if(!await user(req))return res.redirect('/');
  const [currentStart]=week();
  const start=plus(currentStart,7);
  const end=plus(start,6);
  const weekLabel='השבוע הבא';
  const result=await pool.query('SELECT events FROM cloud_event_state WHERE id=1');
  const rows=rowsFor(result.rows[0]?.events||[],start,end);
  const columns=['מקטע','מספר תוכנית','מיקום העבודה','ימים','תאריכים','שעות','השפעה על תח״צ'];
  const cells=r=>[r.segment,r.plan||'—',r.title,r.dayText,r.dateText,r.timeText,r.impact];
  const sections=[['מרכז העיר',r=>Number(r.segment.split('.')[1])<=8],['דרום ומזרח העיר',r=>Number(r.segment.split('.')[1])>=9]];
  if(exportFile){
   const XLSX=require('xlsx');
   const wb=XLSX.utils.book_new();wb.Workbook={Views:[{RTL:true}]};
   for(const [label,filter] of sections){
    const records=rows.filter(filter);
    // All values are plain strings, not spreadsheet formulas.
    const data=[[...columns,'סטטוס'],...records.map(r=>[...cells(r),r.status].map(clean))];
    const ws=XLSX.utils.aoa_to_sheet(data);
    ws['!cols']=[12,18,56,14,21,24,20,16].map(wch=>({wch}));
    ws['!autofilter']={ref:ws['!ref']};
    XLSX.utils.book_append_sheet(wb,ws,label);
   }
   const buffer=XLSX.write(wb,{type:'buffer',bookType:'xlsx',compression:true});
   res.attachment('Tel_Aviv_municipality_'+start+'.xlsx');
   return res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').send(buffer);
  }
  res.type('html').send('<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>עיריית תל אביב | Tachatz Co Pilot</title><style>*{box-sizing:border-box}body{margin:0;font:16px Arial,sans-serif;background:#f4f2f8;color:#27243a}header{background:#60408e;color:white;padding:24px}main{max-width:1400px;margin:auto;padding:20px}h1{margin:0 0 8px}h2{color:#60408e}.toolbar{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}.export{display:inline-block;background:#26734d;color:white;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:bold}.export:hover,.export:focus{background:#1b5639}.table{overflow-x:auto;background:white;border:1px solid #ddd7e8;border-radius:12px}table{width:100%;border-collapse:collapse}th,td{text-align:right;padding:12px;border-bottom:1px solid #e8e3ef}th{background:#eee8f7;white-space:nowrap}td:nth-child(1),td:nth-child(2),td:nth-child(5),td:nth-child(6){direction:ltr;text-align:center;white-space:nowrap}td:nth-child(4){white-space:nowrap;text-align:center}tr.cancelled{background:#fce8e8;color:#8e2020}footer{color:#625c71;margin-top:20px}@media(max-width:700px){main{padding:10px}td,th{padding:8px}}</style><header><h1>עבודות הקו הסגול – תל אביב</h1><div>פורטל תיאום עבודות לעירייה | Tachatz Co Pilot</div><p style="margin:12px 0 0"><a href="/events.html" style="color:white">← חזרה לאירועים</a></p></header><main><div class="toolbar"><p>'+esc(weekLabel)+': <b dir="ltr">'+esc(start.split('-').reverse().join('.')+' – '+end.split('-').reverse().join('.'))+'</b> | '+rows.length+' רשומות עבודה</p><a class="export" href="/municipality/tel-aviv/export.xlsx">הורד Excel</a></div>'+sections.map(([label,filter])=>'<h2>'+label+'</h2><div class="table"><table><thead><tr>'+columns.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+ (rows.filter(filter).map(r=>'<tr class="'+(r.status==='בוטל'?'cancelled':'')+'">'+cells(r).map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="7">אין עבודות להצגה</td></tr>')+'</tbody></table></div>').join('')+'<footer>תצוגה לקריאה בלבד. נתוני תכנון עשויים להשתנות.</footer></main></html>');
 };
 app.get('/municipality/tel-aviv',handle(false));
 app.get('/municipality/tel-aviv/export.xlsx',handle(true));
}
module.exports={register,rowsFor,week};
