const crypto=require('node:crypto');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr=x=>Array.isArray(x)?x:[];
const val=(...x)=>x.find(v=>v!==undefined&&v!==null&&v!=='')??'';
const list=(...x)=>x.filter(Boolean).map(esc).join(' · ');
const css='*{box-sizing:border-box}body{margin:0;background:#eef2f6;color:#172b40;font:16px Arial,sans-serif}header{background:#18364f;color:white;padding:20px}header div,main{max-width:1200px;margin:auto}main{padding:20px}h1{margin:0 0 8px}h2,h3{margin:12px 0}p{line-height:1.6}.clear-filters{display:inline-block;border:1px solid #b9c7d4;border-radius:6px;padding:10px;color:#205577;background:#fff;text-decoration:none;white-space:nowrap}.event-search{margin:0 0 12px}.event-search-tools{display:flex;align-items:flex-end;gap:16px;flex-wrap:wrap}.event-search-field{width:min(100%,500px)}.event-search-tools .event-view-label{display:flex;align-items:center;gap:8px;margin:0;font-weight:400}.event-group-heading{font-size:18px;color:#205577;margin:22px 0 8px;border-bottom:1px solid #d6dfe8;padding-bottom:7px}.event-group-heading[hidden]{display:none}.event-search label{font-weight:600;margin:0 0 6px;display:block}.event-search input{width:min(100%,500px);background:#fff}.client-event[hidden]{display:none!important}.filters{display:flex;align-items:center;flex-wrap:wrap;gap:6px}.filters>.impact-checkbox{margin-inline-start:auto}.filters>label{margin:6px 0}section,details,.filters{background:white;border:1px solid #d6dfe8;border-radius:12px;padding:18px;margin:12px 0}summary{cursor:pointer;font-weight:bold;line-height:1.7}label{display:inline-block;margin:6px}input,select,button{font:inherit;padding:10px;border:1px solid #b9c7d4;border-radius:6px}button{background:#205577;color:white;cursor:pointer}table{border-collapse:collapse;width:100%;background:white}td,th{border:1px solid #ccd7e1;padding:9px;text-align:right}th{background:#e8eff5}.table{overflow:auto}.muted{color:#52697b}.warn{color:#a12525;background:#fff1f0;padding:10px;border-radius:6px}.cancel{color:#a12525}.login{max-width:420px;margin:50px auto}.login label,.login input{display:block;width:100%;margin:8px 0}header form{float:left}bdi{unicode-bidi:isolate}.no-impact{border-right:5px solid #aeb8c3;background:#f5f7f9}.no-impact>summary{color:#687585}.no-impact>summary .impact-checkbox{margin-inline-start:auto;display:inline-flex;align-items:center;gap:8px;cursor:pointer;vertical-align:middle}.impact-checkbox input{width:17px;height:17px;accent-color:#205577;cursor:pointer;margin:0}.impact-toggle{background:#e8eef4;color:#205577;border-color:#b9c7d4;margin-inline-start:6px}.impact-toggle[aria-pressed="true"]{background:#205577;color:white}.impact-label{color:#687585;background:#e5e9ed}.no-impact[open]>summary{color:#526171}.impact{border-right:5px solid #205577}.impact-label{display:inline-block;font-size:12px;font-weight:bold;border-radius:5px;padding:4px 8px;margin-inline-start:12px;background:#e5eaf0;color:#435568}.impact .impact-label{background:#e3edf6;color:#205577}.closure-card{background:#fff7f6;border:1px solid #e9c7c5;border-right:5px solid #ae2020;border-radius:10px;padding:16px}.closure-card h3{color:#842323;margin-bottom:7px}.closure-schedule{line-height:1.7}.route-section-title{margin-top:24px;color:#205577}.event-list-heading{display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin:12px 0}.event-list-heading h2{margin:0}.event-list-heading button{font-size:13px;padding:8px 12px}#pdf-status:empty{display:none}.client-event>summary{min-height:64px}.event-download-actions{display:none}.client-event[open]>.event-download-actions{display:flex;justify-content:flex-end;margin:10px 0}.event-pdf{font-size:12px;padding:8px 12px;margin:0;white-space:nowrap}@media print{.client-event>summary{min-height:0}.client-event[open]>.event-download-actions{display:none}}.client-event-heading{font-weight:700}.client-event-meta{display:block;margin-inline-start:19px;font-weight:400;font-size:14px;line-height:1.7;color:#52697b}.client-event.no-impact .client-event-meta{color:#687585}.client-event{border:2px solid #94a3b8;border-right-width:6px}.client-event.project-p{border-color:#7844aa;background:#fdfbff}.client-event.project-b{border-color:#89552f;background:#fffdfb}.client-event.project-g{border-color:#238455;background:#fbfffc}.client-event.no-impact.project-p{border-color:#c4a7df;background:#fff}.client-event.no-impact.project-b{border-color:#cdb39f;background:#fff}.client-event.no-impact.project-g{border-color:#9fcbb4;background:#fff}.client-event.no-impact.project-other{border-color:#cbd5e1;background:#fff}.client-event.impact.project-p>summary .impact-label{background:#eee6f7;color:#7844aa}.client-event.impact.project-b>summary .impact-label{background:#f4e9df;color:#89552f}.client-event.impact.project-g>summary .impact-label{background:#e4f3eb;color:#238455}.summary-card>summary{color:#205577}.summary-card>.table{margin-top:14px}.summary-period{margin-top:18px}.summary-period-heading{text-align:center;color:#205577;font-size:17px;margin:0 0 10px;line-height:1.7}.summary-period+.summary-period{border-top:1px solid #d6dfe8;padding-top:16px}.summary-card thead th{vertical-align:top;padding-top:9px}.copy-column{display:block;margin:5px 0 0;padding:3px 7px;font-size:11px;background:#fff;color:#205577;border:1px solid #b9c7d4;white-space:nowrap}.copy-column:hover{background:#dce9f2}.copy-status:not(:empty){padding-top:8px;font-size:13px}svg{width:100%;max-height:320px;background:#f3f6f8;border:1px solid #ccd7e1}';
const html=(body)=>'<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>הסדרי תחבורה ציבורית</title><style>'+css+'</style><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"></head><body><header><div><h1>הסדרי תחבורה ציבורית</h1></div></header><main>'+body+'</main><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>'+"(function(){\nconst shapeCache=new Map();let queue=Promise.resolve();\nfunction loadShape(ref){const key=JSON.stringify(ref);if(shapeCache.has(key))return shapeCache.get(key);const task=queue.then(async()=>{const response=await fetch('/clients/shapes?route_id='+encodeURIComponent(ref.routeId)+'&shape_ids='+encodeURIComponent(ref.shapeId),{credentials:'same-origin'});if(!response.ok)throw Error('shape unavailable '+response.status);return response.json()});queue=task.catch(()=>{});shapeCache.set(key,task);task.catch(()=>shapeCache.delete(key));return task}\nfunction init(el){\n if(el.dataset.ready||!el.offsetWidth||!el.offsetHeight||!window.L)return;for(let p=el.parentElement;p;p=p.parentElement){if(p.tagName==='DETAILS'&&!p.open)return;}\n const g=JSON.parse(el.dataset.geometry);el.dataset.ready='1';\n const map=L.map(el,{scrollWheelZoom:false,preferCanvas:true});\n let token='';try{token=localStorage.getItem('elia_copilot_mapbox_access_token')||''}catch(e){}\n const fallback=()=>L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);\n let tiles=token.startsWith('pk.')?L.tileLayer('https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/256/{z}/{x}/{y}@2x?access_token='+encodeURIComponent(token),{maxZoom:20,attribution:'© Mapbox © OpenStreetMap'}).addTo(map):fallback();\n let failed=false;tiles.on('tileerror',()=>{if(failed)return;failed=true;if(token.startsWith('pk.')){map.removeLayer(tiles);tiles=fallback();tiles.on('tileerror',warn)}else warn()});\n function warn(){if(el.parentElement.querySelector('.tile-warning'))return;const p=document.createElement('p');p.className='warn tile-warning';p.textContent='מפת הרקע אינה זמינה כרגע; נתוני ההסטה עדיין מוצגים.';el.after(p)}\n const overlays=L.featureGroup().addTo(map);\n if(g.ring.length>=3)L.polygon(g.ring,{color:'#ae2020',fillOpacity:.22,weight:2}).addTo(overlays);\n for(const path of g.paths)L.polyline(path,{color:'#d32832',weight:5}).addTo(overlays);\n const seen=new Set();for(const m of g.markers){const k=m.xy.join(',')+m.color;if(seen.has(k))continue;seen.add(k);const marker=L.circleMarker(m.xy,{radius:7,color:'#fff',weight:2,fillColor:m.color,fillOpacity:1}).addTo(overlays);const label=document.createElement('span');label.textContent=m.code;marker.bindTooltip(label,{permanent:true,direction:'right',offset:[8,0]});const pop=document.createElement('span');pop.textContent=m.code+' '+m.name;marker.bindPopup(pop)}\n map.fitBounds(overlays.getBounds(),{padding:[35,35],maxZoom:17});\n const arrows=L.layerGroup().addTo(map);\n function drawArrows(){arrows.clearLayers();for(const path of g.paths){const projected=path.map(p=>map.latLngToLayerPoint(p)),tip=projected.at(-1);if(!tip)continue;let base=null;for(let i=projected.length-2;i>=0;i--){if(tip.distanceTo(projected[i])>=2){base=projected[i];break}}if(!base)continue;const len=tip.distanceTo(base),dx=(tip.x-base.x)/len,dy=(tip.y-base.y)/len;const left=L.point(tip.x-19*dx+9*dy,tip.y-19*dy-9*dx),right=L.point(tip.x-19*dx-9*dy,tip.y-19*dy+9*dx);L.polygon([tip,left,right].map(q=>map.layerPointToLatLng(q)),{color:'#c62828',fillColor:'#c62828',fillOpacity:1,weight:1,interactive:false}).addTo(arrows).bringToFront()}}\n drawArrows();map.on('zoomend viewreset',drawArrows);\n if(g.shapeRefs?.length){for(const ref of g.shapeRefs){loadShape(ref).then(data=>{let count=0;for(const shape of data.shapes||[]){if(String(shape.id)!==ref.shapeId||shape.points?.length<2)continue;L.polyline(shape.points,{color:'#2563eb',weight:4,opacity:.85}).addTo(map).bringToBack();count++}if(!count)throw Error('shape missing')}).catch(()=>shapeWarning(el))}}else if(el.dataset.routeMap==='yes')shapeWarning(el);\n function shapeWarning(el){if(el.parentElement.querySelector('.shape-warning'))return;const p=document.createElement('p');p.className='muted shape-warning';p.textContent='מסלול מקורי אינו זמין לפי מזהה הצורה השמור.';el.after(p)}\n if(window.ResizeObserver)new ResizeObserver(()=>map.invalidateSize()).observe(el);\n}\ndocument.addEventListener('click',async ev=>{const button=ev.target.closest('.copy-column');if(!button)return;ev.preventDefault();ev.stopPropagation();const table=button.closest('table'),index=Number(button.dataset.copyColumn),status=button.closest('.summary-card').querySelector('.copy-status');const values=Array.from(table.tBodies[0].rows,row=>row.cells[index]?.textContent.trim()??'');const value=values.join('\\r\\n');try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(value)}else{const t=document.createElement('textarea');t.value=value;t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.select();const ok=document.execCommand('copy');t.remove();if(!ok)throw Error('copy failed')}status.textContent='העמודה הועתקה — '+values.length+' שורות';}catch(err){status.textContent='ההעתקה לא הצליחה. יש לאפשר גישה ללוח ההעתקה בדפדפן.'}});\ndocument.addEventListener('change',ev=>{if(ev.target.matches('.impact-checkbox input,.filters select[name=operator],.filters select[name=project],.filters input[name=week],.filters select[name=week]'))ev.target.form.requestSubmit()});\nconst eventSearch=document.getElementById('client-event-search'),viewMode=document.getElementById('client-view-mode'),eventList=document.getElementById('client-event-list');\nif(eventSearch&&viewMode&&eventList){const cards=Array.from(eventList.querySelectorAll('.client-event'));const normalize=s=>String(s).normalize('NFKC').toLowerCase().replace(/[׳״'\"]/g,'').replace(/\\s+/g,' ').trim();const entries=cards.map(card=>({card,text:normalize(card.textContent)}));let headings=[];try{const savedView=sessionStorage.getItem('elia-client-view');if(['city','days','all'].includes(savedView))viewMode.value=savedView}catch{}function applySearch(){const terms=normalize(eventSearch.value).split(' ').filter(Boolean);let count=0;for(const entry of entries){const match=terms.every(t=>entry.text.includes(t));entry.card.hidden=!match;if(match)count++}for(const group of headings)group.heading.hidden=group.cards.every(card=>card.hidden);document.getElementById('client-event-count').textContent=count;document.getElementById('client-search-empty').hidden=count!==0||!terms.length;scan()}function regroup(){for(const g of headings)g.heading.remove();headings=[];if(viewMode.value==='all'){eventList.append(...cards);applySearch();return}const byDays=viewMode.value==='days',groups=new Map();for(const card of cards){const key=byDays?card.dataset.dateGroup:card.dataset.city;if(!groups.has(key))groups.set(key,{key,cards:[],first:card.dataset.firstDate||'',weekdays:card.dataset.weekdays||''});const g=groups.get(key);g.cards.push(card);if(card.dataset.firstDate&&(!g.first||card.dataset.firstDate<g.first))g.first=card.dataset.firstDate}const sorted=[...groups.values()].sort((a,b)=>byDays?(!a.key?1:!b.key?-1:a.first.localeCompare(b.first)||a.key.localeCompare(b.key)):a.key.localeCompare(b.key,'he'));for(const g of sorted){const heading=document.createElement('h3');heading.className='event-group-heading';if(byDays&&g.key){heading.append(document.createTextNode(g.weekdays+' · '));const date=document.createElement('bdi');date.dir='ltr';date.textContent=g.key;heading.append(date)}else heading.textContent=g.key||'ימים לא צוינו';eventList.append(heading,...g.cards);headings.push({heading,cards:g.cards})}applySearch()}eventSearch.addEventListener('input',applySearch);viewMode.addEventListener('change',()=>{try{sessionStorage.setItem('elia-client-view',viewMode.value)}catch{}regroup()});regroup();}\nlet downloading=false;\ndocument.addEventListener('click',async ev=>{const one=ev.target.closest('.event-pdf:not(.branded-pdf)'),all=ev.target.closest('#download-all-events');if(!one&&!all)return;ev.preventDefault();ev.stopPropagation();if(downloading||exporting)return;const cards=one?[one.closest('.client-event')]:Array.from(document.querySelectorAll('.client-event:not([hidden])'));const ids=cards.map(c=>c.dataset.eventId).filter(Boolean);const status=document.getElementById('pdf-status');if(!ids.length){status.textContent='אין אירועים להורדה';return}downloading=true;const button=one||all;button.disabled=true;status.textContent='מפיק '+ids.length+' קבצים…';try{const operator=document.querySelector('select[name=operator]')?.value||'';if(all&&cards.every(c=>c.querySelector('.branded-pdf'))){if(!confirm('ייצוא ZIP בתבנית המקורית אינו זמין כרגע. להוריד את הקבצים בתבנית הפורטל?')){status.textContent='ההורדה בוטלה';return}}const response=await fetch('/clients/download',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids,operator,zip:!!all})});if(!response.ok)throw Error('HTTP '+response.status);const blob=await response.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;const name=response.headers.get('Content-Disposition')?.match(/filename\\*=UTF-8''([^;]+)/);a.download=name?decodeURIComponent(name[1]):all?'Tachatz_Co_Pilot_events.zip':'Tachatz_Co_Pilot_event.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);status.textContent='הקבצים הורדו בהצלחה'}catch(e){status.textContent='ההורדה נכשלה. נסו שוב או הורידו אירוע בודד. '+e.message}finally{downloading=false;button.disabled=false}});\nlet exporting=false;\ndocument.addEventListener('click',ev=>{const button=ev.target.closest('.branded-pdf');if(!button)return;ev.preventDefault();ev.stopPropagation();if(exporting||downloading)return;exporting=true;button.disabled=true;const old=button.textContent;button.textContent='מכין PDF…';const token=crypto.randomUUID();const frame=document.createElement('iframe');frame.style.cssText='position:fixed;left:-1600px;top:0;width:1440px;height:1000px;border:0';const cleanup=()=>{clearTimeout(timer);window.removeEventListener('message',receive);frame.remove();button.disabled=false;button.textContent=old;exporting=false};const timer=setTimeout(()=>{cleanup();alert('זמן ההפקה הסתיים. נסו שוב.')},240000);\nasync function receive(event){if(event.origin!==location.origin||event.source!==frame.contentWindow||event.data?.token!==token)return;const data=event.data;if(data.type==='elia-pdf-progress'){button.textContent=data.label||'מכין PDF…';return}if(data.type==='elia-pdf-error'){cleanup();alert(data.error||'הפקת PDF נכשלה');return}if(data.type!=='elia-html-ready')return;try{if(!Array.isArray(data.pages)||!data.pages.length)throw Error('לא הופקו עמודים');const print=document.createElement('iframe');print.style.cssText='position:fixed;width:1px;height:1px;left:0;bottom:0;border:0';document.body.append(print);const d=print.contentDocument;d.open();d.write('<!doctype html><html lang=\"he\"><head><meta charset=\"utf-8\"><style>@page{size:13.333333in 7.5in;margin:0}body{margin:0;font-family:Arial,sans-serif}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}.print-page{position:relative;width:1280px;height:720px;overflow:hidden;break-after:page}.print-page:last-child{break-after:auto}</style></head><body></body></html>');d.close();d.title=String(data.name||'Tachatz_Co_Pilot').replace(/\\.pdf$/i,'');for(const page of data.pages){if(!(page.width>0&&page.height>0))throw Error('מידות עמוד שגויות');const p=d.createElement('section');p.className='print-page';p.innerHTML=page.html;const slide=p.firstElementChild;slide.style.transformOrigin='top left';slide.style.transform='scale('+1280/page.width+','+720/page.height+')';d.body.append(p)}await Promise.all([...d.images].map(img=>img.decode()));const title=document.title;document.title=d.title;print.contentWindow.addEventListener('afterprint',()=>{document.title=title;print.remove();cleanup()},{once:true});clearTimeout(timer);print.contentWindow.focus();print.contentWindow.print()}catch(e){cleanup();alert('הפקת PDF נכשלה: '+e.message)}}\nwindow.addEventListener('message',receive);frame.src='/clients/presentation?event='+encodeURIComponent(button.dataset.event)+'&batchPdf='+token+'&batchHtml=1&clientPresentation=1';document.body.append(frame)});\nfunction scan(){document.querySelectorAll('.client-map').forEach(el=>{if(!el.dataset.ready&&el.getBoundingClientRect().top<window.innerHeight+300&&el.getBoundingClientRect().bottom>-300)init(el)})}\ndocument.addEventListener('toggle',()=>requestAnimationFrame(scan),true);\nwindow.addEventListener('load',scan);window.addEventListener('scroll',scan,{passive:true});window.addEventListener('resize',scan);scan();\n})();"+'</script></body></html>';
const login=msg=>html('<section class="login"><h2>כניסה לפורטל לקוחות</h2>'+ (msg?'<p class="warn">'+esc(msg)+'</p>':'')+'<form method="post" action="/clients/login"><label>שם משתמש<input name="username" autocomplete="username" required maxlength="32" dir="ltr"></label><label>סיסמה<input name="password" type="password" autocomplete="current-password" required maxlength="128" dir="ltr"></label><button>כניסה</button></form></section>');
const cookie='elia_client_preview';
const equal=(a,b)=>{const h=x=>crypto.createHash('sha256').update(String(x)).digest();return crypto.timingSafeEqual(h(a),h(b))};
const sign=(v,key)=>crypto.createHmac('sha256',key).update(v).digest('hex');
const authorized=(req,key)=>{const t=(req.headers.cookie||'').match(/(?:^|;\s*)elia_client_preview=([a-f0-9]+\.[0-9]+\.[a-f0-9]+)(?:;|$)/)?.[1];if(!t)return false;const [nonce,exp,sig]=t.split('.');return Number(exp)>Date.now()&&equal(sig,sign(nonce+'.'+exp,key))};
const stop=s=>[s?.stop_code||s?.stop_id,s?.stop_name].map(esc);
const blocks=e=>arr(e.blockages).length?e.blockages:[e];
function dates(b,e){return arr(b.selectedDates).length?b.selectedDates:arr(e.selectedDates).length?e.selectedDates:[]}
function dateMatch(e,start,end){return blocks(e).some(b=>{const d=dates(b,e);if(d.length)return d.some(x=>x>=start&&x<=end);const a=val(b.dateFrom,e.dateFrom),z=val(b.dateTo,e.dateTo,a);return a&&a<=end&&z>=start})}
function schedule(b,e){return '<div class="closure-schedule">'+routeSchedule({},b,e).replace(/^ · /,'')+'</div>'}
function closureTitle(b){const street=String(b.street||'').trim(),cross=arr(b.crossStreets).filter(Boolean);if(b.locationType==='צומת'||cross.length)return 'צומת '+[street,...cross].filter(Boolean).join(' / ');const direction=b.bothDirections?'בשני הכיוונים':String(b.direction||'').trim();return [street+(b.fromStreet?' מ'+b.fromStreet:'')+(b.toStreet?' עד '+b.toStreet:''),direction].filter(Boolean).join(' — ')||'מיקום החסימה לא הוגדר';}


function clientLocationTitle(e){
 const bs=blocks(e);if(bs.length<2)return e.eventTitle||bs.map(closureTitle).join(' / ');
 const norm=x=>String(x||'').trim().replace(/\s+/g,' ');
 const titles=new Map();
 for(const b of bs){
  if(!norm(b.street))continue;
  const title=closureTitle(b),cross=arr(b.crossStreets).filter(Boolean);
  const key=b.locationType==='צומת'||cross.length?'junction:'+JSON.stringify([...new Set([b.street,...cross].map(norm).filter(Boolean))].sort()):'street:'+norm(title);
  if(!titles.has(key))titles.set(key,title);
 }
 const legacy=bs.map(closureTitle).filter(Boolean).join(' / '),oldStreetTitle=[...new Set(bs.map(b=>norm(b.street)).filter(Boolean))].join('-');
 if(e.mergedTitle&&e.mergedTitle!==legacy&&e.mergedTitle!==oldStreetTitle)return e.mergedTitle;
 return [...titles.values()].join(' · ')||e.eventTitle||legacy;
}

// A self-contained geographic overlay, independent of third-party tile availability.
function point(p){if(!Array.isArray(p)||p.length<2||p[0]==null||p[1]==null)return null;const a=Number(p[0]),b=Number(p[1]);return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180?[a,b]:null}
function stopPoint(s){return point([s?.stop_lat,s?.stop_lon])}
function planShapeRef(p){let route=String(p.routeId??p.route_id??''),shape=String(p.shapeId??p.shape_id??'');if(!shape||!route){try{const k=JSON.parse(p.patternKey||p.key||'null');if(Array.isArray(k)){route=route||String(k[0]??'');shape=shape||String(k[1]??'')}}catch{}}return route&&shape?{routeId:route,shapeId:shape}:null}
function originalAlternative(p,s){if(!s||s.stop_id==null)return false;const id=String(s.stop_id);try{const k=JSON.parse(p.patternKey||String(p.key||'').split('::')[0]);const ref=planShapeRef(p);if(ref&&Array.isArray(k)&&String(k[0])===ref.routeId&&String(k[1])===ref.shapeId&&Array.isArray(k[2]))return k[2].some(x=>String(x)===id);}catch{}return [p.exitStop,p.reentryStop,p.firstStop].some(t=>t?.stop_id!=null&&String(t.stop_id)===id);}
function mapView(b,plan=null){
 const ring=arr(b.sitePolygon?.coordinates?.[0]).map(p=>point([p?.[1],p?.[0]])).filter(Boolean);
 const ps=plan?[plan]:[];
 const paths=ps.map(p=>arr(p.path).map(point).filter(Boolean)).filter(p=>p.length>1);
 const markers=[];for(const p of ps){for(const [st,color] of [[p.exitStop,'#2563eb'],[p.reentryStop,'#2563eb'],[p.firstStop,'#2563eb'],...arr(p.cancelledStops).flatMap(s=>[[s,'#bd252e'],[s.alternative,originalAlternative(p,s.alternative)?'#2563eb':'#15803d']])]){const xy=stopPoint(st);if(xy)markers.push({xy,color,code:st.stop_code||st.stop_id||'',name:st.stop_name||''})}}
 const focus=[...ring,...paths.flat(),...markers.map(m=>m.xy)];if(!focus.length)return plan?'':'<p class="muted">לא נשמר מצולע חסימה.</p>';
 const ref=plan?planShapeRef(plan):null;const shapeRefs=ref?[ref]:[];
 const payload={ring,paths,markers,shapeRefs};
 return '<div class="map-preview '+(plan?'route-map':'closure-map')+'"><h3>'+(plan?'מפת הסטה':'מפת החסימה')+'</h3><div class="client-map" dir="ltr" data-route-map="'+(plan?'yes':'no')+'" data-geometry="'+esc(JSON.stringify(payload))+'" style="height:420px;border:1px solid #ccd7e1;background:#eef3f5"></div><p class="muted">'+(plan?'אדום — חסימה / הסטה / תחנה מבוטלת · כחול — מסלול מקורי, כולל תחנה חלופית במסלול · ירוק — תחנה חלופית מחוץ למסלול.':'אדום — תחום החסימה בלבד.')+'</p></div>';
}
function activePlanDates(p,b,e){
 const active=val(b.workType,e.workType)==='עבודות רצופות'?['continuous']:dates(b,e);
 const selected=Array.isArray(p.planDates)?p.planDates:active;
 const excluded=new Set(arr(e.routeDateOverrides).filter(x=>String(x.routeId)===String(p.routeId)).flatMap(x=>arr(x.dates)));
 return [...new Set(selected.filter(d=>active.includes(d)&&!excluded.has(d)))].sort();
}
function routeSchedule(p,b,e){
 const days=activePlanDates(p,b,e);
 const hours=day=>{const h=b.dailyHours?.[day]||{};return [val(h.timeFrom,b.timeFrom,e.timeFrom),val(h.timeTo,b.timeTo,e.timeTo)]};
 const timeLabel=h=>h[0]&&h[1]?'<bdi dir="ltr">'+esc(h[0]+'–'+h[1])+'</bdi>':'שעות לא הוגדרו';
 const iso=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d));
 const weekday=d=>['א׳','ב׳','ג׳','ד׳','ה׳','ו׳','שבת'][new Date(d+'T12:00:00Z').getUTCDay()];
 const compact=(a,z)=>{if(a===z)return '<bdi>'+esc(displayDate(a))+'</bdi>';const sameMonth=a.slice(0,7)===z.slice(0,7),date=sameMonth?a.slice(8)+'-'+z.split('-').reverse().join('.'):a.split('-').reverse().join('.')+'–'+z.split('-').reverse().join('.');return 'ימים '+esc(weekday(a)+'-'+weekday(z))+' <bdi dir="ltr">'+esc(date)+'</bdi>'};
 const groups=[];for(const day of days.length?days:['continuous']){const h=hours(day),g=groups.at(-1);if(g&&iso(day)&&iso(g.last)&&Date.parse(day)-Date.parse(g.last)===86400000&&g.h[0]===h[0]&&g.h[1]===h[1])g.last=day;else groups.push({first:day,last:day,h})}
 return ' · '+groups.map(g=>{const d=g.first==='continuous'?'<bdi>'+esc([displayDate(val(b.dateFrom,e.dateFrom)),displayDate(val(b.dateTo,e.dateTo))].filter(Boolean).join(' – '))+'</bdi>':iso(g.first)&&iso(g.last)?compact(g.first,g.last):'<bdi>'+esc(displayDate(g.first))+'</bdi>';return d+' '+timeLabel(g.h)}).join(' | ');
}
function routeVariants(b,e){
 const local=b.affectedRouteAnalysis?.data;
 if(local?.status==='ready'&&Array.isArray(local.variants))return local.variants;
 return [...arr(local?.variants),...arr(e.eventImpactAnalysis?.data?.variants)];
}
function activeRoutePlan(p,b,e){
 if(!activePlanDates(p,b,e).length)return false;
 const local=b.affectedRouteAnalysis?.data;
 if(local?.status==='ready'&&Array.isArray(local.variants))return local.variants.some(v=>String(v.route_id)===String(p.routeId));
 const global=e.eventImpactAnalysis?.data;
 if(blocks(e).length===1&&global?.status==='ready'&&Array.isArray(global.variants))return global.variants.some(v=>String(v.route_id)===String(p.routeId));
 return true;
}
function planOperator(p,b,e){const v=routeVariants(b,e).find(x=>String(x.route_id)===String(p.routeId))||{};return String(val(v.agency_name,p.agencyName,p.operatorName,'מפעיל לא ידוע')).trim()}
function eventOperators(e){if(e.noTransitImpact===true)return [];return [...new Set(blocks(e).flatMap(b=>[...routeVariants(b,e).map(v=>v.agency_name),...arr(b.routeDeviations).filter(p=>activeRoutePlan(p,b,e)).map(p=>planOperator(p,b,e))]).filter(Boolean).map(x=>String(x).trim()))]}
function plans(b,e,operator=''){const variants=routeVariants(b,e);const routeLabel=p=>{const v=variants.find(x=>String(x.route_id)===String(p.routeId))||{};return String(val(v.route_short_name,p.routeShortName,p.routeNumber,p.routeId))};return arr(b.routeDeviations).filter(p=>activeRoutePlan(p,b,e)&&(!operator||planOperator(p,b,e)===operator)).sort((a,b)=>routeLabel(a).localeCompare(routeLabel(b),'he',{numeric:true})).map(p=>{const v=variants.find(x=>String(x.route_id)===String(p.routeId))||{};const identity=String(v.route_desc||p.route_desc||'').match(/^(\d{5})-([123])-(.+)$/);const direction=val(identity?.[2],v.direction,p.direction,'לא ידוע');const alternative=val(identity?.[3],v.alternative,p.alternative,'לא ידועה');const route=val(v.route_short_name,p.routeShortName,p.routeNumber,p.routeId);const agency=val(v.agency_name,p.agencyName,p.operatorName);const rows=arr(p.cancelledStops).map(s=>{const a=s.alternative;const alt=a?.none===true?['אין','']:a&&(a.stop_id||a.stop_code)?stop(a):['טרם נקבעה',''];return '<tr><td>'+stop(s).join('</td><td>')+'</td><td>'+alt.join('</td><td>')+'</td></tr>'}).join('');return '<details><summary>'+list(agency,'קו '+route,'כיוון '+direction,'חלופה '+alternative)+routeSchedule(p,b,e)+'</summary>'+(p.needsReview?'<p class="warn">נדרשת בדיקה מחדש — לא לביצוע</p>':'')+mapView(b,p)+(p.drivingInstructions?'<p>'+esc(p.drivingInstructions)+'</p>':'')+(rows?'<div class="table"><table><thead><tr><th>קוד תחנה מבוטלת</th><th>שם תחנה מבוטלת</th><th>קוד תחנה חלופית</th><th>שם תחנה חלופית</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<p class="muted">אין תחנות מבוטלות שמורות בתוכנית זו.</p>')+'</details>'}).join('')}
function displayDate(day){if(day==='continuous')return 'עבודות רצופות';if(!/^\d{4}-\d{2}-\d{2}$/.test(String(day)))return String(day);const d=new Date(day+'T12:00:00Z');if(!Number.isFinite(d.getTime()))return String(day);return 'יום '+['א׳','ב׳','ג׳','ד׳','ה׳','ו׳','שבת'][d.getUTCDay()]+' '+day.split('-').reverse().join('.');}
function overview(e,operator=''){
 const groups=new Map();
 for(const b of blocks(e)){
 const variants=routeVariants(b,e);
 for(const p of arr(b.routeDeviations).filter(p=>activeRoutePlan(p,b,e))){
 if(operator&&planOperator(p,b,e)!==operator)continue;
 const v=variants.find(x=>String(x.route_id)===String(p.routeId))||{};
 const route=val(v.route_short_name,p.routeShortName,p.routeNumber,p.routeId),agency=val(v.agency_name,p.agencyName,p.operatorName,'מפעיל לא ידוע');
 const applicable=activePlanDates(p,b,e);
 for(const day of applicable){
 const h=b.dailyHours?.[day]||b;const hours=val(h.timeFrom,b.timeFrom,e.timeFrom)+'–'+val(h.timeTo,b.timeTo,e.timeTo);
 for(const st of arr(p.cancelledStops)){
 const a=st.alternative;const alt=a?.none===true?['','אין']:a&&(a.stop_id||a.stop_code)?[a.stop_code||a.stop_id,a.stop_name]:['','טרם נקבעה'];
 const fields=[day,hours,st.stop_code||st.stop_id,st.stop_name,agency,...alt,p.needsReview?'נדרשת בדיקה':''];
 const k=JSON.stringify(fields);if(!groups.has(k))groups.set(k,{fields,routes:new Set()});groups.get(k).routes.add(String(route));
 }
 }
 }
 }
 if(!groups.size)return '';
 const merged=new Map();
 for(const {fields:f,routes} of groups.values()){
  const routeList=[...routes].sort((a,b)=>a.localeCompare(b,'he',{numeric:true})).join(', ');
  const values=[...f.slice(1,5),routeList,...f.slice(5)];
  const key=JSON.stringify(values);if(!merged.has(key))merged.set(key,{values,days:new Set()});merged.get(key).days.add(f[0]);
 }
 const periods=new Map();
 for(const {values,days} of merged.values()){
  const sorted=[...days].sort(),hours=values[0],key=JSON.stringify([sorted,hours]);
  if(!periods.has(key))periods.set(key,{days:sorted,hours,rows:[]});
  periods.get(key).rows.push(values.slice(1));
 }
 const headers=['מק״ט מבוטל','תחנה מבוטלת','מפעיל','קווים','מק״ט חלופי','תחנה חלופית','הערה'];
 const head=headers.map((x,i)=>'<th>'+x+([0,3,4].includes(i)?'<button type="button" class="copy-column" data-copy-column="'+i+'" title="העתק את כל העמודה" aria-label="העתק עמודת '+esc(x)+'">העתק <span aria-hidden="true">⧉</span></button>':'')+'</th>').join('');
 const tables=[...periods.values()].sort((a,b)=>a.days[0].localeCompare(b.days[0])||a.hours.localeCompare(b.hours)||a.days.join(',').localeCompare(b.days.join(','))).map(period=>{
  const validDays=period.days.filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d));
  const date=validDays.length===period.days.length?esc(cardWeekdays(validDays))+' <bdi dir="ltr">'+esc(cardDateRanges(validDays))+'</bdi>':esc(period.days.map(displayDate).join(' | '));
  const heading=date+' · <bdi dir="ltr">'+esc(period.hours)+'</bdi>';
  const rows=period.rows.sort((a,b)=>String(a[0]).localeCompare(String(b[0]),'he',{numeric:true})).map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('');
  return '<div class="summary-period"><h3 class="summary-period-heading">'+heading+'</h3><div class="table"><table><thead><tr>'+head+'</tr></thead><tbody>'+rows+'</tbody></table></div></div>';
 }).join('');
 return '<details class="summary-card"><summary>תחנות מושפעות — סיכום כללי</summary>'+tables+'<div class="copy-status muted" role="status" aria-live="polite"></div></details>';
}
function cardDateRanges(days){
 const ranges=[];for(const day of [...new Set(days)].filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))).sort()){const last=ranges.at(-1);if(last&&Date.parse(day)-Date.parse(last.end)===86400000&&day.slice(0,7)===last.end.slice(0,7))last.end=day;else ranges.push({start:day,end:day})}
 const months=new Map();for(const {start,end} of ranges){const key=start.slice(0,7);if(!months.has(key))months.set(key,[]);months.get(key).push(start===end?start.slice(8):start.slice(8)+'-'+end.slice(8))}
 return [...months].map(([month,parts])=>parts.join('+')+'.'+month.slice(5,7)+'.'+month.slice(0,4)).join(' + ');
}
function cardWeekdays(days){
 const indexes=[...new Set(days.map(d=>new Date(d+'T12:00:00Z').getUTCDay()).filter(Number.isFinite))].sort((a,b)=>a-b);
 const names=['א׳','ב׳','ג׳','ד׳','ה׳','ו׳','שבת'],ranges=[];
 for(const i of indexes){const last=ranges.at(-1);if(last&&last.end+1===i)last.end=i;else ranges.push({start:i,end:i})}
 return indexes.length?(indexes.length===1?'יום ':'ימים ')+ranges.map(r=>r.start===r.end?names[r.start]:names[r.start]+'-'+names[r.end]).join('+'):'';
}
function cardSchedule(e){
 const bs=blocks(e),groups=new Map(),allDates=[],continuous=[];
 const types=[...new Set(bs.map(b=>val(b.workType,e.workType)).filter(Boolean))];
 for(const b of bs){
  if(val(b.workType,e.workType)==='עבודות רצופות'){
   const from=val(b.dateFrom,e.dateFrom),to=val(b.dateTo,e.dateTo),start=val(b.timeFrom,e.timeFrom),end=val(b.timeTo,e.timeTo);
   const label=[from?displayDate(from):'',start,to?'עד '+displayDate(to):'',end].filter(Boolean).join(' ');
   if(label&&!continuous.includes(label))continuous.push(label);
   allDates.push(...[from,to].filter(Boolean));continue;
  }
  for(const raw of dates(b,e)){if(!/^\d{4}-\d{2}-\d{2}$/.test(raw))continue;const h=b.dailyHours?.[raw]||{},from=val(h.timeFrom,b.timeFrom,e.timeFrom),to=val(h.timeTo,b.timeTo,e.timeTo);let day=raw;
   if(val(b.workType,e.workType)==='עבודות לילה'&&from&&Number.parseInt(from,10)<12){day=new Date(Date.parse(raw)-86400000).toISOString().slice(0,10)}
   allDates.push(day);const key=JSON.stringify([from,to]);if(!groups.has(key))groups.set(key,{from,to,days:[]});groups.get(key).days.push(day);
  }
 }
 const spans=[...groups.values()].map(g=>esc(cardWeekdays(g.days))+(groups.size>1||continuous.length?' <bdi dir="ltr">'+esc(cardDateRanges(g.days))+'</bdi>':'')+' '+(g.from&&g.to?'<bdi dir="ltr">'+esc(g.from+'–'+g.to)+'</bdi>':'שעות לא הוגדרו'));
 spans.push(...continuous.map(esc));
 let date=cardDateRanges(allDates);
 if(continuous.length){const sorted=[...new Set(allDates)].filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)).sort();const a=sorted[0],z=sorted.at(-1);if(a&&z)date=a===z?cardDateRanges([a]):a.slice(0,7)===z.slice(0,7)?a.slice(8)+'-'+z.split('-').reverse().join('.'):a.split('-').reverse().join('.')+'–'+z.split('-').reverse().join('.')}
 return {weekdays:cardWeekdays(allDates),type:types.length===1?(types[0]==='עבודות רצופות'?'עבודות ברצף':types[0]):types.length>1?'עבודות מרובות':e.workType||'',date,schedule:spans.join(' | ')||'תאריכים ושעות טרם הוגדרו'};
}
function clientEventHeader(e){
 const p=cardSchedule(e),name=String(clientLocationTitle(e)).trim().replace(/^חסימת\s+(?=צומת(?:\s|$))/,'').replace(/\s*\/\s*/g,'/');
 const title=list(e.city,p.type,name)+(p.date?' · <bdi dir="ltr">'+esc(p.date)+'</bdi>':'')+(e.eventStatus==='בוטל'?' · בוטל':'');
 const operators=eventOperators(e).sort((a,b)=>a.localeCompare(b,'he'));
 return '<span class="client-event-heading">'+title+' <span class="impact-label">'+(e.noTransitImpact===true?'ללא השפעה על תח״צ':'השפעה על תח״צ')+'</span></span><span class="client-event-meta">'+p.schedule+'</span><span class="client-event-meta">'+(e.noTransitImpact===true?'ללא השפעה על תח״צ':'מפעילים מושפעים: '+esc(operators.join(', ')||'טרם זוהו'))+'</span>';
}
function event(e,operator='',staff=false,canDownload=true){const noImpact=e.noTransitImpact===true;const projectClass=e.railLine==='הקו הסגול'?'project-p':e.railLine==='הקו החום'?'project-b':e.railLine==='הקו הירוק'?'project-g':'project-other';return '<details class="client-event '+projectClass+' '+(noImpact?'no-impact':'impact')+'" data-event-id="'+esc(e.id)+'" data-city="'+esc(e.city||'עיר לא צוינה')+'" data-date-group="'+esc(cardSchedule(e).date||'')+'" data-weekdays="'+esc(cardSchedule(e).weekdays||'')+'" data-first-date="'+esc(blocks(e).flatMap(b=>dates(b,e).length?dates(b,e):[val(b.dateFrom,e.dateFrom)]).filter(Boolean).sort()[0]||'')+'"><summary>'+clientEventHeader(e)+'</summary>'+''+(e.eventStatus==='בוטל'?'<p class="cancel">אירוע בוטל — לא לביצוע</p>':'')+'<p>'+list(e.railLine,e.segment,e.noTransitImpact===true?'ללא השפעה על תחבורה ציבורית':'השפעה על תחבורה ציבורית')+'</p>'+(noImpact?'':overview(e,operator))+blocks(e).map((b,i)=>'<section><div class="closure-card"><h3>חסימה '+(i+1)+' · '+esc(closureTitle(b))+'</h3>'+schedule(b,e)+mapView(b)+'</div>'+(noImpact?'':'<h3 class="route-section-title">הסדרי תחבורה ציבורית</h3>'+(plans(b,e,operator)||'<p class="muted">אין תוכניות הסטה שמורות לחסימה זו.</p>'))+'</section>').join('')+'</details>'}
function exportName(e){return [e.city,e.workType,clientLocationTitle(e),cardSchedule(e).date].filter(Boolean).join('_').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,100)||'event'}
function printMap(g,originals,mapIndex){const clip='clip'+mapIndex,arrow='arrow'+mapIndex;
 const focus=[...g.ring,...g.paths.flat(),...g.markers.map(m=>m.xy)];if(!focus.length)return '';
 const lat=focus.reduce((a,p)=>a+p[0],0)/focus.length,lon=focus.reduce((a,p)=>a+p[1],0)/focus.length,c=Math.cos(lat*Math.PI/180);
 const project=p=>[(p[1]-lon)*c,p[0]-lat];const pts=focus.map(project),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),scale=Math.min(830/Math.max(maxX-minX,.0004),320/Math.max(maxY-minY,.0004));
 const xy=p=>{const [x,y]=project(p);return [450+(x-(minX+maxX)/2)*scale,190-(y-(minY+maxY)/2)*scale]};
 const path=a=>a.map(p=>xy(p).map(n=>n.toFixed(2)).join(',')).join(' ');
 const line=(p,color)=>'<polyline points="'+path(p)+'" fill="none" stroke="'+color+'" stroke-width="3" stroke-linejoin="round"/>';
 return '<svg viewBox="0 0 900 380" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto"><defs><clipPath id="'+clip+'"><rect width="900" height="380"/></clipPath><marker id="'+arrow+'" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6Z" fill="#c62828"/></marker></defs><rect width="900" height="380" fill="#f2f5f7"/><g clip-path="url(#'+clip+')">'+originals.map(p=>line(p,'#2563eb')).join('')+(g.ring.length>=3?'<polygon points="'+path(g.ring)+'" fill="#e34b4b" fill-opacity=".25" stroke="#ae2020" stroke-width="2"/>':'')+g.paths.map(p=>'<polyline points="'+path(p)+'" fill="none" stroke="#c62828" stroke-width="4" marker-end="url(#'+arrow+')"/>').join('')+g.markers.map(m=>{const [x,y]=xy(m.xy);return '<circle cx="'+x+'" cy="'+y+'" r="5" fill="'+m.color+'" stroke="white"/><text x="'+(x+7)+'" y="'+(y-6)+'" font-size="12">'+esc(m.code)+'</text>'}).join('')+'</g></svg><p class="muted">תרשים גאוגרפי ללא שכבת רחובות — לעיון בלבד. מפת הרחובות זמינה בפורטל.</p>';
}
async function printableEvent(e,operator,pool){
 let body=event(e,operator).replace(/<details(?=[ >])/g,'<details open').replace(/<button[^>]*>.*?<\/button>/gs,'');
 const pattern=/<div class="client-map"[^>]*data-geometry="([^"]*)"[^>]*><\/div>/g;
 let result='',last=0;const cache=new Map();
 for(const m of body.matchAll(pattern)){
  result+=body.slice(last,m.index);last=m.index+m[0].length;
  const decode=t=>t.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
  const g=JSON.parse(decode(m[1])),originals=[];
  for(const ref of arr(g.shapeRefs)){const key=JSON.stringify(ref);if(!cache.has(key)){const {rows}=await pool.query('SELECT s.shape_pt_lat,s.shape_pt_lon FROM elia_gtfs.shapes s WHERE s.shape_id=$1 AND EXISTS(SELECT 1 FROM elia_gtfs.trips t WHERE t.route_id=$2 AND t.shape_id=s.shape_id) ORDER BY s.shape_pt_sequence LIMIT 20001',[ref.shapeId,ref.routeId]);cache.set(key,rows.length<=20000?rows.map(r=>point([r.shape_pt_lat,r.shape_pt_lon])).filter(Boolean):[])}const p=cache.get(key);if(p.length>1)originals.push(p)}
  result+=printMap(g,originals,m.index)+(g.shapeRefs.length&&!originals.length?'<p class="warn">מסלול מקורי אינו זמין.</p>':'');
 }
 result+=body.slice(last);
 return '<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><style>'+css+'@page{size:A4 landscape;margin:12mm}body{background:white;font:12px Arial,sans-serif}main{padding:0}details,section{padding:8px;margin:8px 0}h1{font-size:19px}h3{font-size:14px}.map-preview{break-inside:avoid}.table{overflow:visible}table{font-size:11px}thead{display:table-header-group}tr{break-inside:avoid}th,td{padding:5px}svg{max-height:260px}summary{list-style:none}.client-event-meta{font-size:12px}.copy-status{display:none}</style><main><h1>Tachatz Co Pilot — הסדרי תחבורה ציבורית</h1>'+result+'</main></html>';
}
function register(app,pool,user){
 if(process.env.APP_ENV==='development')return;
 const password=process.env.CLIENT_REVIEW_PASSWORD,key=crypto.randomBytes(32).toString('hex');let attempts=0,reset=Date.now()+60000;
 const guard=(req,res,next)=>{res.set('X-Robots-Tag','noindex, nofollow');res.set('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline' https://unpkg.com; script-src 'unsafe-inline' https://unpkg.com; connect-src 'self'; img-src 'self' data: blob: https://tile.openstreetmap.org https://api.mapbox.com https://unpkg.com;  form-action 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'");next()};

 // Public export is scoped to the same event visibility as /clients.
 // Only fields used by the presentation are sent; no raw event records or internal write access.
 const exportPick=(o,keys)=>Object.fromEntries(keys.filter(k=>o&&Object.prototype.hasOwnProperty.call(o,k)).map(k=>[k,o[k]]));
 const exportStop=s=>s&&exportPick(s,['stop_id','stop_code','stop_name','stop_lat','stop_lon','none']);
 const exportMovement=m=>({...exportPick(m,['fromStopId','toStopId']),fromStop:exportStop(m.fromStop),toStop:exportStop(m.toStop)});
 const exportPlan=p=>({...exportPick(p,['routeId','shapeId','shape_id','patternKey','key','planType','planDates','needsReview','sharedPlanId','path','drivingInstructions']),firstStop:exportStop(p.firstStop),exitStop:exportStop(p.exitStop),reentryStop:exportStop(p.reentryStop),cancelledStops:arr(p.cancelledStops).map(s=>({...exportStop(s),alternative:exportStop(s.alternative)}))});
 const exportBlock=b=>{
  const analysis=b.affectedRouteAnalysis?.data;
  const out={...exportPick(b,['street','fromStreet','toStreet','locationType','crossStreets','direction','bothDirections','workType','dateFrom','dateTo','selectedDates','timeFrom','timeTo']),
   dailyHours:Object.fromEntries(Object.entries(b.dailyHours||{}).map(([d,h])=>[d,exportPick(h,['timeFrom','timeTo'])])),
   sitePolygon:b.sitePolygon?exportPick(b.sitePolygon,['type','coordinates']):undefined,
   forbiddenMovements:arr(b.forbiddenMovements).map(exportMovement),
   shapeMovements:{selected:arr(b.shapeMovements?.selected),movements:arr(b.shapeMovements?.movements).filter(m=>arr(b.shapeMovements?.selected).includes(m.id)).map(m=>exportPick(m,['id','shapeIds']))},
   routeDeviations:arr(b.routeDeviations).map(exportPlan)};
  if(analysis)out.affectedRouteAnalysis={data:{...exportPick(analysis,['status','timeMethod','hourFiltered','calendarFiltered','windows','unresolvedTripCount']),variants:arr(analysis.variants).map(v=>({...exportPick(v,['route_id','route_short_name','agency_id','agency_name','route_desc','shape_id']),movements:arr(v.movements).map(m=>exportPick(m,['fromStopId','toStopId']))}))}};
  return out;
 };
 const exportProjection=e=>{
  const out={...exportBlock(e),...exportPick(e,['id','city','railLine','segment','eventTitle','mergedTitle','eventStatus','workType','dateFrom','dateTo','selectedDates','timeFrom','timeTo','presentationExcludedRouteIds','noTransitImpact']),importSource:!!e.importSource,routeDateOverrides:arr(e.routeDateOverrides).map(x=>exportPick(x,['routeId','dates']))};
  if(arr(e.blockages).length)out.blockages=e.blockages.map(exportBlock);
  if(e.eventStatus==='בוטל'){out.mergedTitle='אירוע בוטל — לא לביצוע · '+clientLocationTitle(e)}
  return out;
 };
 async function clientExportEvent(req){
  const id=String(req.query.event||'');
  if(!id||id.length>200)return null;
  const signedIn=!!(await user(req))||authorized(req,key);
  const result=await pool.query('SELECT events FROM cloud_event_state WHERE id=1');
  const event=arr(result.rows[0]?.events).find(e=>String(e.id)===id);
  return event&&(signedIn||dateMatch(event,'2026-12-13','2026-12-26'))?event:null;
 }
 function clientExportShapeAllowed(e,route,shape){
  return blocks(e).some(b=>arr(b.affectedRouteAnalysis?.data?.variants).some(v=>String(v.route_id)===route&&String(v.shape_id)===shape));
 }
 app.get('/clients/presentation',guard,async(req,res)=>{
  const event=await clientExportEvent(req);if(!event)return res.sendStatus(404);
  if(!/^[a-f0-9-]{36}$/i.test(String(req.query.batchPdf||''))||req.query.batchHtml!=='1'||Object.keys(req.query).some(k=>!['event','batchPdf','batchHtml','clientPresentation'].includes(k)))return res.sendStatus(400);
  const fs=require('node:fs/promises'),path=require('node:path');
  let page=await fs.readFile(path.join(__dirname,'presentation-editor.html'),'utf8');
  const safe=JSON.stringify([exportProjection(event)]).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  const original="let events=[];\ntry{const res=await fetch('/api/events');if(!res.ok)throw Error('load');events=(await res.json()).events;}catch(e){alert('טעינת האירוע נכשלה');}";
  if(!page.includes(original))return res.sendStatus(503);
  page=page.replace(original,()=> 'let events='+safe+';');
  page=page.replace("try{const stored=JSON.parse(localStorage.getItem(CLOSURE_KEY));if(stored&&typeof stored==='object')records=stored}catch{}",'');
  const scopedQuery='event='+encodeURIComponent(String(event.id)).replace(/'/g,'%27');
  page=page.replace("fetch('/api/gtfs/route-patterns?'+query)","fetch('/clients/presentation-data/route-patterns?"+scopedQuery+"&'+query)").replace("fetch('/api/gtfs/route-shapes?'+query)","fetch('/clients/presentation-data/route-shapes?"+scopedQuery+"&'+query)");
  page=page.replace("'/api/presentation/backgrounds/'+encodeURIComponent(projectKey)+'/'+n+'?v=3'","'/clients/presentation-art/'+encodeURIComponent(projectKey)+'/'+n+'?"+scopedQuery+"&v=3'");
  // Disable the editor's save action entirely in this read-only copy.
  page=page.replace(/^ \$\('saveRouteSelection'\)\.onclick=.*$/m," $('saveRouteSelection').onclick=()=>{};");
  page=page.replace('</head>','<style>body{pointer-events:none}header,.background-setup,.slide-switch,.preview-controls,.export-actions,.notice{visibility:hidden}</style></head>');
  res.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/dist/leaflet.js https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js; style-src 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/dist/leaflet.css; img-src 'self' data: blob: https://api.mapbox.com https://tile.openstreetmap.org https://*.basemaps.cartocdn.com https://unpkg.com/leaflet@1.9.4/dist/images/; connect-src 'self' https://nominatim.openstreetmap.org https://api.mapbox.com https://tile.openstreetmap.org https://*.basemaps.cartocdn.com blob: data:; font-src 'self' data:; form-action 'self'; frame-ancestors 'self'; base-uri 'none'");
  res.set('X-Frame-Options','SAMEORIGIN');res.type('html').send(page);
 });
 app.get('/clients/presentation-art/:project/:slide',guard,async(req,res)=>{
  const e=await clientExportEvent(req);if(!e)return res.sendStatus(404);
  const {project,slide}=req.params;
  const expected=({'הקו הסגול':'purple','הקו החום':'brown','הקו הירוק':'green'})[e.railLine]||'purple';
  if(project!==expected||!['1','2','3','4','5'].includes(slide))return res.sendStatus(404);
  res.type('image/png').sendFile(require('node:path').join(__dirname,'template-artwork',project,slide+'.png'));
 });

 app.get('/clients/presentation-data/route-patterns',guard,async(req,res)=>{
 const scoped=await clientExportEvent(req);if(!scoped)return res.sendStatus(404);
 const id=String(req.query.route_id||'');const shapes=String(req.query.shape_ids||'').split(',').filter(Boolean);
 if(!id||id.length>200||shapes.length>50||shapes.some(x=>x.length>200))return res.sendStatus(400);
 if(!shapes.length||!shapes.every(shape=>clientExportShapeAllowed(scoped,id,shape)))return res.sendStatus(404);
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
 app.get('/clients/presentation-data/route-shapes',guard,async(req,res)=>{
 const scoped=await clientExportEvent(req);if(!scoped)return res.sendStatus(404);
 const routeId=String(req.query.route_id||'');const ids=String(req.query.shape_ids||'').split(',').filter(Boolean);
 if(!routeId||routeId.length>200||ids.length>50||ids.some(x=>x.length>200))return res.sendStatus(400);
 if(!ids.length||!ids.every(shape=>clientExportShapeAllowed(scoped,routeId,shape)))return res.sendStatus(404);
 try{
  const result=await pool.query(`SELECT s.shape_id,s.shape_pt_lat,s.shape_pt_lon FROM elia_gtfs.shapes s
   WHERE s.shape_id=ANY($2::text[]) AND EXISTS(SELECT 1 FROM elia_gtfs.trips t WHERE t.route_id=$1 AND t.shape_id=s.shape_id)
   ORDER BY s.shape_id,s.shape_pt_sequence LIMIT 100001`,[routeId,ids]);
  if(result.rows.length>100000)return res.status(413).json({status:'too_large'});
  const shapes=new Map();for(const r of result.rows){if(!shapes.has(r.shape_id))shapes.set(r.shape_id,[]);if(r.shape_pt_lat!==null&&r.shape_pt_lon!==null)shapes.get(r.shape_id).push([r.shape_pt_lat,r.shape_pt_lon])}
  return res.json({shapes:[...shapes].map(([id,points])=>({id,points}))});
 }catch(e){console.error('GTFS route shapes',e.code||e.message);return res.status(503).json({status:'error'})}
});
 app.get('/clients',guard,async(req,res)=>{const staff=await user(req);const signedIn=!!staff||authorized(req,key);const publicWeeks=['2026-12-13','2026-12-20'];const requestedWeek=String(req.query.week||'2026-12-20');const week=signedIn?requestedWeek:publicWeeks.includes(requestedWeek)?requestedWeek:'2026-12-20';if(!/^\d{4}-\d{2}-\d{2}$/.test(week)||!Number.isFinite(Date.parse(week)))return res.sendStatus(400);const end=new Date(Date.parse(week)+6*86400000).toISOString().slice(0,10);const rows=(await pool.query('SELECT events FROM cloud_event_state WHERE id=1')).rows;const all=arr(rows[0]?.events).filter(e=>dateMatch(e,week,end));const projects=[...new Set(all.map(e=>String(e.railLine||'')).filter(Boolean))].sort();const project=String(req.query.project||'');const showAll=req.query.impact==='all';const operators=[...new Set(all.filter(e=>!project||String(e.railLine)===project).flatMap(eventOperators))].sort((a,b)=>a.localeCompare(b,'he'));const requestedOperator=String(req.query.operator||'');const operator=operators.includes(requestedOperator)?requestedOperator:'';const events=all.filter(e=>(!project||String(e.railLine)===project)&&(showAll||e.noTransitImpact!==true)&&(!operator||eventOperators(e).includes(operator))).sort((a,b)=>String(a.segment||'').localeCompare(String(b.segment||''),'he',{numeric:true}));res.send(html('<form class="filters" method="get" action="/clients"><label>תחילת שבוע '+(signedIn?'<input type="date" name="week" value="'+esc(week)+'">':'<select name="week">'+publicWeeks.map(w=>'<option value="'+w+'" '+(w===week?'selected':'')+'>'+w.split('-').reverse().join('/')+'</option>').join('')+'</select>')+'</label><label>פרויקט <select name="project"><option value="">כל הפרויקטים</option>'+projects.map(p=>'<option '+(p===project?'selected ':'')+'value="'+esc(p)+'">'+esc(p)+'</option>').join('')+'</select></label><label>מפעיל <select name="operator"><option value="">כל המפעילים</option>'+operators.map(o=>'<option '+(o===operator?'selected ':'')+'value="'+esc(o)+'">'+esc(o)+'</option>').join('')+'</select></label><button type="submit" hidden style="display:none">הצג</button> <a class="clear-filters" href="/clients?week='+encodeURIComponent(week)+'">נקה בחירה</a> <label class="impact-checkbox"><input type="checkbox" name="impact" value="all" '+(showAll?'checked':'')+'> הצג אירועים ללא השפעה על תח״צ</label></form><div class="event-list-heading"><h2>אירועים · <span id="client-event-count">'+events.length+'</span></h2><button type="button" id="download-all-events" hidden disabled title="הורדה מרוכזת בתבנית המקורית אינה זמינה כרגע" style="display:none;opacity:.45;cursor:not-allowed">הורד את כל הקבצים</button></div><p id="pdf-status" role="status" class="muted"></p><div class="event-search"><div class="event-search-tools"><div class="event-search-field"><label for="client-event-search">חיפוש חופשי</label><input id="client-event-search" type="search" placeholder="חיפוש לפי עיר, רחוב, מקטע, מפעיל, קו או תחנה" autocomplete="off"></div><label class="event-view-label">תצוגה <select id="client-view-mode"><option value="all">כללית</option><option value="city" selected>לפי עיר</option><option value="days">לפי ימים</option></select></label></div><p id="client-search-empty" class="muted" hidden>לא נמצאו אירועים התואמים לחיפוש.</p></div><p class="muted">לחצו על אירוע להצגת חסימות, שעות, תוכניות הסטה וטבלאות תחנות. ניתן לסמן ולהעתיק טקסט ישירות.</p>'+'<div id="client-event-list">'+(events.map(e=>event(e,operator,!!staff,false)).join('')||'<section>אין אירועים לתקופה שנבחרה.</section>')+'</div>'));});
 const mantamTable=()=>pool.query('CREATE TABLE IF NOT EXISTS mantam_event_status (event_id text PRIMARY KEY, revision text NOT NULL, handled boolean NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');
 const revision=e=>crypto.createHash('sha256').update(JSON.stringify([e.eventTitle,e.eventStatus,e.noTransitImpact,e.city,e.segment,e.dateFrom,e.dateTo,e.selectedDates,e.timeFrom,e.timeTo,blocks(e).map(b=>[b.street,b.fromStreet,b.toStreet,b.direction,b.bothDirections,b.selectedDates,b.dateFrom,b.dateTo,b.timeFrom,b.timeTo,b.dailyHours,b.sitePolygon,b.routeDeviations])])).digest('hex');
 const mantamEvents=async()=>arr((await pool.query('SELECT events FROM cloud_event_state WHERE id=1')).rows[0]?.events).filter(e=>e.id&&dateMatch(e,'2026-12-13','2026-12-19')&&e.noTransitImpact!==true);
 app.get('/clients/mantam',guard,async(req,res)=>{
  res.set('Cache-Control','no-store');
  await mantamTable();const all=await mantamEvents();const projects=[...new Set(all.map(e=>String(e.railLine||'')).filter(Boolean))].sort();const project=String(req.query.project||'');const operators=[...new Set(all.filter(e=>!project||String(e.railLine)===project).flatMap(eventOperators))].sort((a,b)=>a.localeCompare(b,'he'));const operator=operators.includes(String(req.query.operator||''))?String(req.query.operator):'';const events=all.filter(e=>(!project||String(e.railLine)===project)&&(!operator||eventOperators(e).includes(operator))).sort((a,b)=>String(a.segment||'').localeCompare(String(b.segment||''),'he',{numeric:true}));const filters='<form class="filters" method="get" action="/clients/mantam"><label>תחילת שבוע <input type="date" value="2026-12-13" disabled></label><label>פרויקט <select name="project"><option value="">כל הפרויקטים</option>'+projects.map(p=>'<option '+(p===project?'selected ':'')+'value="'+esc(p)+'">'+esc(p)+'</option>').join('')+'</select></label><label>מפעיל <select name="operator"><option value="">כל המפעילים</option>'+operators.map(o=>'<option '+(o===operator?'selected ':'')+'value="'+esc(o)+'">'+esc(o)+'</option>').join('')+'</select></label><a class="clear-filters" href="/clients/mantam">נקה בחירה</a></form><div class="event-search"><div class="event-search-tools"><div class="event-search-field"><label for="mantam-search">חיפוש חופשי</label><input id="mantam-search" type="search" placeholder="חיפוש לפי עיר, רחוב, מקטע, מפעיל, קו או תחנה"></div><label class="event-view-label">תצוגה <select id="mantam-view"><option value="all">כללית</option><option value="city">לפי עיר</option><option value="days">לפי ימים</option></select></label></div></div>';const statuses=new Map((await pool.query('SELECT * FROM mantam_event_status')).rows.map(s=>[s.event_id,s]));
  const checked=e=>{const s=statuses.get(String(e.id));return s?.handled===true&&s.revision===revision(e)};
  const cards=events.map(e=>{const id=String(e.id),rev=revision(e),done=checked(e),st=statuses.get(id);return '<article class="mantam-card '+(done?'done':'')+'"><label class="mantam-check"><input type="checkbox" data-id="'+esc(id)+'" data-revision="'+rev+'" '+(done?'checked':'')+'> טופל</label><span class="mantam-time" role="status">'+(done?esc(new Date(st.updated_at).toLocaleString('he-IL',{timeZone:'Asia/Jerusalem'})):'')+'</span>'+event(e,operator,false,false).replace('<details class="summary-card">','<details class="summary-card" open>')+'</article>'}).join('');
  const script=()=>{const count=()=>{const boxes=[...document.querySelectorAll('.mantam-check input')];document.getElementById('mantam-count').textContent=boxes.filter(b=>b.checked).length+' מתוך '+boxes.length;const filter=document.getElementById('mantam-filter').value,terms=document.getElementById('mantam-search').value.trim().toLowerCase().split(/\s+/).filter(Boolean);boxes.forEach(b=>{const card=b.closest('article');card.hidden=filter==='done'&&!b.checked||filter==='pending'&&b.checked||!terms.every(t=>card.textContent.toLowerCase().includes(t))});document.querySelectorAll('.mantam-group').forEach(h=>{let n=h.nextElementSibling,visible=false;while(n&&!n.classList.contains('mantam-group')){if(!n.hidden)visible=true;n=n.nextElementSibling}h.hidden=!visible})};document.getElementById('mantam-filter').addEventListener('change',count);document.getElementById('mantam-search').addEventListener('input',count);const list=document.getElementById('mantam-list'),original=[...list.children];document.getElementById('mantam-view').addEventListener('change',ev=>{list.querySelectorAll('.mantam-group').forEach(h=>h.remove());const mode=ev.target.value;if(mode==='all')list.append(...original);else{const groups=new Map();original.forEach(card=>{const d=card.querySelector('.client-event').dataset,k=mode==='city'?d.city:d.dateGroup;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(card)});for(const [k,cards] of groups){const h=document.createElement('h3');h.className='event-group-heading mantam-group';h.textContent=k||'לא צוין';list.append(h,...cards)}}count()});document.addEventListener('change',async ev=>{const b=ev.target;if(!b.matches('.mantam-check input'))return;const wanted=b.checked,card=b.closest('article'),msg=card.querySelector('.mantam-time');b.disabled=true;msg.textContent='שומר…';try{const r=await fetch('/clients/mantam/status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:b.dataset.id,revision:b.dataset.revision,handled:wanted})});if(!r.ok)throw Error('save');const data=await r.json();b.checked=data.handled;card.classList.toggle('done',data.handled);msg.textContent=data.handled?new Date(data.updated_at).toLocaleString('he-IL',{timeZone:'Asia/Jerusalem'}):'';}catch(e){b.checked=!wanted;msg.textContent='השמירה נכשלה — רעננו ונסו שוב';}finally{b.disabled=false;count()}});count()};
  res.send(html('<style>.mantam-card{border:2px solid #c5d2df;border-radius:12px;background:white;margin:14px 0;padding:16px}.mantam-card.done{background:white;border-color:#c5d2df}.mantam-card.done>details{opacity:.5}.mantam-card.done>details[open],.mantam-card.done>details:focus-within{opacity:1}.mantam-check{font-size:25px;font-weight:bold;display:inline-flex;align-items:center;gap:12px;float:left;flex-direction:row-reverse;margin-left:0}.mantam-card>details{clear:both}.mantam-time{float:left;padding-top:12px}.mantam-check input{width:30px;height:30px;accent-color:#27945b;cursor:pointer}.mantam-time{margin-inline-start:12px;color:#52697b}.mantam-card[hidden]{display:none}.mantam-card .copy-column{background:#ffe082;color:#493400;border:1px solid #be8c19;font-weight:700;font-size:13px;padding:5px 10px;min-height:28px}.mantam-card .copy-column:hover,.mantam-card .copy-column:focus-visible{background:#ffca45;color:#352600;border-color:#926600}</style><h2>משל״ט נתיבי איילון</h2>'+filters+'<p>טופלו: <strong id="mantam-count"></strong> · <label>סטטוס טיפול <select id="mantam-filter"><option value="all">הכל</option><option value="pending">טרם טופלו</option><option value="done">טופלו</option></select></label></p><div id="mantam-list">'+cards+'</div><script>('+script.toString()+')();</script>'));
 });
 app.post('/clients/mantam/status',guard,async(req,res)=>{
  if(req.get('origin')!=='https://elia-copilot.onrender.com'||!req.is('application/json'))return res.sendStatus(403);
  const {id,revision:rev,handled}=req.body||{};if(typeof id!=='string'||typeof rev!=='string'||typeof handled!=='boolean')return res.sendStatus(400);
  const e=(await mantamEvents()).find(e=>String(e.id)===id);if(!e||revision(e)!==rev)return res.sendStatus(409);
  if(handled&&(e.eventStatus==='בוטל'||blocks(e).some(b=>arr(b.routeDeviations).some(p=>p.needsReview))))return res.sendStatus(409);
  await mantamTable();const {rows}=await pool.query('INSERT INTO mantam_event_status(event_id,revision,handled) VALUES($1,$2,$3) ON CONFLICT(event_id) DO UPDATE SET revision=excluded.revision,handled=excluded.handled,updated_at=now() RETURNING handled,updated_at',[id,rev,handled]);res.json(rows[0]);
 });
 app.get('/clients/shapes',guard,async(req,res)=>{const signedIn=!!(await user(req))||authorized(req,key);const routeId=String(req.query.route_id||''),shapeId=String(req.query.shape_ids||'');if(!routeId||!shapeId||routeId.length>200||shapeId.length>200)return res.sendStatus(400);try{const events=(await pool.query('SELECT events FROM cloud_event_state WHERE id=1')).rows[0]?.events||[];if(!events.some(e=>(signedIn||dateMatch(e,'2026-12-13','2026-12-26'))&&blocks(e).some(b=>arr(b.routeDeviations).some(p=>{const ref=planShapeRef(p);return ref?.routeId===routeId&&ref?.shapeId===shapeId}))))return res.sendStatus(404);const {rows}=await pool.query(`SELECT s.shape_pt_lat,s.shape_pt_lon FROM elia_gtfs.shapes s WHERE s.shape_id=ANY($2::text[]) AND EXISTS(SELECT 1 FROM elia_gtfs.trips t WHERE t.route_id=$1 AND t.shape_id=s.shape_id) ORDER BY s.shape_pt_sequence LIMIT 100001`,[routeId,[shapeId]]);if(rows.length>100000)return res.sendStatus(413);res.json({shapes:[{id:shapeId,points:rows.map(r=>point([r.shape_pt_lat,r.shape_pt_lon])).filter(Boolean)}]})}catch(e){console.error('Client GTFS shape lookup',e.code||e.message);res.sendStatus(503)}});

 let exportBusy=false;
 app.post('/clients/download',guard,async(req,res)=>{
  if(!await user(req)&&!authorized(req,key))return res.sendStatus(401);
  const ids=req.body?.ids,operator=String(req.body?.operator||''),zip=req.body?.zip===true;
  if(!Array.isArray(ids)||!ids.length||ids.length>60||ids.some(id=>typeof id!=='string'||id.length>200)||new Set(ids).size!==ids.length||(!zip&&ids.length!==1)||operator.length>120)return res.sendStatus(400);
  if(exportBusy)return res.status(429).send('Export busy');exportBusy=true;
  let browser,tmp;
  const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),run=require('node:util').promisify(require('node:child_process').execFile);
  try{
   const all=arr((await pool.query('SELECT events FROM cloud_event_state WHERE id=1')).rows[0]?.events);
   const selected=ids.map(id=>all.find(e=>String(e.id)===id));if(selected.some(e=>!e))return res.sendStatus(404);
   const chromium=require('@sparticuz/chromium'),puppeteer=require('puppeteer-core');
   browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true,timeout:30000});
   const page=await browser.newPage();await page.setJavaScriptEnabled(false);await page.setRequestInterception(true);page.on('request',request=>request.abort().catch(()=>{}));
   if(zip)tmp=await fs.mkdtemp(path.join(os.tmpdir(),'elia-client-'));
   const names=[];
   for(let i=0;i<selected.length;i++){const e=selected[i];await page.setContent(await printableEvent(e,operator,pool),{waitUntil:'domcontentloaded',timeout:30000});const bytes=Buffer.from(await page.pdf({preferCSSPageSize:true,printBackground:true,timeout:30000}));const name=(zip?String(i+1).padStart(2,'0')+'_':'')+exportName(e)+'.pdf';if(!zip){res.set('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(name));return res.type('application/pdf').send(bytes)}await fs.writeFile(path.join(tmp,name),bytes);names.push(name)}
   const output=path.join(tmp,'events.zip');await run('python3',['-c','import sys,zipfile,pathlib; p=pathlib.Path(sys.argv[1]); z=zipfile.ZipFile(p/"events.zip","w",zipfile.ZIP_DEFLATED); [z.write(p/n,n) for n in sys.argv[2:]]; z.close()',tmp,...names],{timeout:90000});const bytes=await fs.readFile(output);res.set('Content-Disposition',"attachment; filename*=UTF-8''Tachatz_Co_Pilot_events.zip");res.type('application/zip').send(bytes);
  }catch(e){console.error('Client PDF export',e.code||e.message);if(!res.headersSent)res.sendStatus(503)}finally{if(browser)await browser.close().catch(()=>{});if(tmp)await fs.rm(tmp,{recursive:true,force:true}).catch(()=>{});exportBusy=false}
 });
 app.post('/clients/login',guard,(req,res)=>{if(!password||password.length<16)return res.sendStatus(503);if(Date.now()>reset){attempts=0;reset=Date.now()+60000}if(++attempts>10)return res.status(429).send(login('נא לנסות שוב בעוד דקה.'));if(!equal(req.body.username,'Client')||!equal(req.body.password,password))return res.status(401).send(login('שם משתמש או סיסמה שגויים.'));const v=crypto.randomBytes(24).toString('hex')+'.'+(Date.now()+8*3600000);res.cookie(cookie,v+'.'+sign(v,key),{httpOnly:true,secure:true,sameSite:'strict',path:'/clients',maxAge:8*3600000});res.redirect(303,'/clients')});
 app.post('/clients/logout',guard,(req,res)=>{res.clearCookie(cookie,{httpOnly:true,secure:true,sameSite:'strict',path:'/clients'});res.redirect(303,'/clients')});
}
module.exports={register};
